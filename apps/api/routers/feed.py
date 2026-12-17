"""Social feed: posts, comments, likes (canonical db_models.social)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

import db_models as m

from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, get_optional_user
from schemas.post import (
    CommentCreate,
    CommentOut,
    FeedOut,
    LikeOut,
    PostCreate,
    PostOut,
    PostUpdate,
)

router = APIRouter(tags=["feed"])


def _post_out(db: Session, post: m.Post, viewer: m.User | None) -> PostOut:
    out = PostOut.model_validate(post)
    out.author_name = post.author.name if post.author else None
    out.author_avatar = post.author.avatar_url if post.author else None
    out.liked_by_me = (
        db.query(m.Like)
        .filter(m.Like.post_id == post.id, m.Like.user_id == viewer.id)
        .first()
        is not None
        if viewer
        else False
    )
    return out


def _get_post_or_404(db: Session, post_id: str, public_only: bool = True) -> m.Post:
    try:
        post = db.get(m.Post, as_uuid(post_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="Post not found")
    if not post or (public_only and not post.is_public):
        raise HTTPException(status_code=404, detail="Post not found")
    return post


@router.get("/posts", response_model=FeedOut)
def list_posts(
    limit: int = Query(default=20, le=100),
    offset: int = 0,
    author_id: str | None = None,
    db: Session = Depends(get_db),
    viewer: m.User | None = Depends(get_optional_user),
):
    query = db.query(m.Post).filter(m.Post.is_public.is_(True))
    if author_id:
        try:
            query = query.filter(m.Post.author_id == as_uuid(author_id))
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid author_id")
    total = query.count()
    posts = query.order_by(m.Post.created_at.desc()).offset(offset).limit(limit).all()
    return FeedOut(items=[_post_out(db, p, viewer) for p in posts], total=total)


@router.post("/posts", response_model=PostOut, status_code=status.HTTP_201_CREATED)
def create_post(payload: PostCreate, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = m.Post(author_id=user.id, body=payload.body, media_url=payload.media_url, is_public=payload.is_public)
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_out(db, post, user)


@router.get("/posts/{post_id}", response_model=PostOut)
def get_post(post_id: str, db: Session = Depends(get_db), viewer: m.User | None = Depends(get_optional_user)):
    return _post_out(db, _get_post_or_404(db, post_id), viewer)


@router.patch("/posts/{post_id}", response_model=PostOut)
def update_post(
    post_id: str,
    payload: PostUpdate,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = _get_post_or_404(db, post_id, public_only=False)
    if post.author_id != user.id and user.role != "owner":
        raise HTTPException(status_code=403, detail="Not your post")
    for field in ("body", "media_url", "is_public"):
        value = getattr(payload, field)
        if value is not None:
            setattr(post, field, value)
    db.commit()
    db.refresh(post)
    return _post_out(db, post, user)


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(post_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = _get_post_or_404(db, post_id, public_only=False)
    if post.author_id != user.id and user.role != "owner":
        raise HTTPException(status_code=403, detail="Not your post")
    db.delete(post)
    db.commit()
    return None


@router.post("/posts/{post_id}/like", response_model=LikeOut)
def like_post(post_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = _get_post_or_404(db, post_id)
    existing = db.query(m.Like).filter(m.Like.post_id == post.id, m.Like.user_id == user.id).first()
    if not existing:
        db.add(m.Like(post_id=post.id, user_id=user.id))
        post.likes_count = (post.likes_count or 0) + 1
        db.commit()
        db.refresh(post)
    return LikeOut(liked=True, likes_count=post.likes_count)


@router.delete("/posts/{post_id}/like", response_model=LikeOut)
def unlike_post(post_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = _get_post_or_404(db, post_id, public_only=False)
    existing = db.query(m.Like).filter(m.Like.post_id == post.id, m.Like.user_id == user.id).first()
    if existing:
        db.delete(existing)
        post.likes_count = max((post.likes_count or 1) - 1, 0)
        db.commit()
        db.refresh(post)
    return LikeOut(liked=False, likes_count=post.likes_count)


@router.get("/posts/{post_id}/comments", response_model=list[CommentOut])
def list_comments(post_id: str, db: Session = Depends(get_db), limit: int = Query(default=50, le=200)):
    post = _get_post_or_404(db, post_id)
    comments = (
        db.query(m.Comment)
        .filter(m.Comment.post_id == post.id)
        .order_by(m.Comment.created_at.asc())
        .limit(limit)
        .all()
    )
    out: list[CommentOut] = []
    for c in comments:
        item = CommentOut.model_validate(c)
        item.author_name = c.author.name if c.author else None
        out.append(item)
    return out


@router.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def create_comment(
    post_id: str,
    payload: CommentCreate,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = _get_post_or_404(db, post_id)
    comment = m.Comment(post_id=post.id, author_id=user.id, text=payload.text)
    post.comments_count = (post.comments_count or 0) + 1
    db.add(comment)
    db.commit()
    db.refresh(comment)
    item = CommentOut.model_validate(comment)
    item.author_name = user.name
    return item
