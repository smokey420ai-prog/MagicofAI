"""User profiles, CRUD, and follow graph.

Public surfaces (profile, followers/following, user search) return
PublicUserOut only — never email, role, or trial state. Searching
BY email is owner-only; regular users search name/username. The full
UserOut is returned only to the account holder (/users/me) and on
owner-only admin routes (routers/owner.py)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

import db_models as m

from core.deps import get_db
from core.ids import as_uuid
from core.social_safety import hidden_author_ids, is_blocked_either
from core.security import get_current_user, get_optional_user
from schemas.user import FollowOut, PublicUserOut, UserOut, UserProfileOut, UserUpdate

router = APIRouter(tags=["users"])


def _profile(db: Session, target: m.User, viewer: m.User | None) -> UserProfileOut:
    followers = db.query(m.Follow).filter(m.Follow.following_id == target.id).count()
    following = db.query(m.Follow).filter(m.Follow.follower_id == target.id).count()
    posts = db.query(m.Post).filter(m.Post.author_id == target.id).count()
    is_following = False
    if viewer and viewer.id != target.id:
        is_following = (
            db.query(m.Follow)
            .filter(m.Follow.follower_id == viewer.id, m.Follow.following_id == target.id)
            .first()
            is not None
        )
    out = UserProfileOut.model_validate(target)
    out.followers_count = followers
    out.following_count = following
    out.posts_count = posts
    out.is_following = is_following
    return out


def _get_user_or_404(db: Session, user_id: str) -> m.User:
    try:
        target = db.get(m.User, as_uuid(user_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="User not found")
    if not target or not target.is_active:
        raise HTTPException(status_code=404, detail="User not found")
    return target


@router.get("/users/me", response_model=UserOut)
def get_me(user: m.User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.patch("/users/me", response_model=UserOut)
def update_me(payload: UserUpdate, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    for field in ("name", "display_name", "avatar_url", "bio", "location"):
        value = getattr(payload, field)
        if value is not None:
            setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/users", response_model=list[PublicUserOut])
def list_users(
    q: str | None = Query(default=None, description="search name/username (email: owner only)"),
    limit: int = Query(default=20, le=100),
    offset: int = 0,
    db: Session = Depends(get_db),
    user: m.User = Depends(get_current_user),
):
    query = db.query(m.User).filter(m.User.is_active.is_(True))
    if q:
        like = f"%{q}%"
        # Email matching is owner-only: regular users cannot probe
        # whether an email address has an account. Results are
        # public-safe either way (no email/role/trial fields).
        match = (
            m.User.name.ilike(like)
            | m.User.username.ilike(like)
            | m.User.display_name.ilike(like)
        )
        if user.role == "owner":
            match = match | m.User.email.ilike(like)
        query = query.filter(match)
    hidden = hidden_author_ids(db, user.id)
    users = [u for u in query.order_by(m.User.created_at.desc()).all()
             if u.id not in hidden]
    return [PublicUserOut.model_validate(u) for u in users[offset:offset + limit]]


@router.get("/users/{user_id}", response_model=UserProfileOut)
def get_user(
    user_id: str,
    db: Session = Depends(get_db),
    viewer: m.User | None = Depends(get_optional_user),
):
    target = _get_user_or_404(db, user_id)
    # Block enforcement: a block in either direction hides the profile
    # entirely (404, same as feed) — no existence leak.
    if viewer is not None and is_blocked_either(db, viewer.id, target.id):
        raise HTTPException(status_code=404, detail="User not found")
    return _profile(db, target, viewer)


@router.post("/users/{user_id}/follow", response_model=FollowOut, status_code=status.HTTP_201_CREATED)
def follow(user_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    target = _get_user_or_404(db, user_id)
    if is_blocked_either(db, user.id, target.id):
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == user.id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")
    existing = (
        db.query(m.Follow)
        .filter(m.Follow.follower_id == user.id, m.Follow.following_id == target.id)
        .first()
    )
    if existing:
        return FollowOut.model_validate(existing)
    rel = m.Follow(follower_id=user.id, following_id=target.id)
    db.add(rel)
    db.commit()
    db.refresh(rel)
    return FollowOut.model_validate(rel)


@router.delete("/users/{user_id}/follow", status_code=status.HTTP_204_NO_CONTENT)
def unfollow(user_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    target = _get_user_or_404(db, user_id)
    rel = (
        db.query(m.Follow)
        .filter(m.Follow.follower_id == user.id, m.Follow.following_id == target.id)
        .first()
    )
    if rel:
        db.delete(rel)
        db.commit()
    return None


@router.get("/users/{user_id}/followers", response_model=list[PublicUserOut])
def followers(user_id: str, db: Session = Depends(get_db), limit: int = Query(default=50, le=200),
              viewer: m.User | None = Depends(get_optional_user)):
    target = _get_user_or_404(db, user_id)
    if viewer is not None and is_blocked_either(db, viewer.id, target.id):
        raise HTTPException(status_code=404, detail="User not found")
    rows = (
        db.query(m.User)
        .join(m.Follow, m.Follow.follower_id == m.User.id)
        .filter(m.Follow.following_id == target.id, m.User.is_active.is_(True))
        .order_by(m.Follow.created_at.desc())
        .limit(limit)
        .all()
    )
    hidden = hidden_author_ids(db, viewer.id) if viewer else set()
    return [PublicUserOut.model_validate(u) for u in rows if u.id not in hidden]


@router.get("/users/{user_id}/following", response_model=list[PublicUserOut])
def following(user_id: str, db: Session = Depends(get_db), limit: int = Query(default=50, le=200),
              viewer: m.User | None = Depends(get_optional_user)):
    target = _get_user_or_404(db, user_id)
    if viewer is not None and is_blocked_either(db, viewer.id, target.id):
        raise HTTPException(status_code=404, detail="User not found")
    rows = (
        db.query(m.User)
        .join(m.Follow, m.Follow.following_id == m.User.id)
        .filter(m.Follow.follower_id == target.id, m.User.is_active.is_(True))
        .order_by(m.Follow.created_at.desc())
        .limit(limit)
        .all()
    )
    hidden = hidden_author_ids(db, viewer.id) if viewer else set()
    return [PublicUserOut.model_validate(u) for u in rows if u.id not in hidden]
