"""Social feed: posts, comments, likes, scheduled posts.

Blocks are enforced in both directions (core.social_safety): blocked
members' posts are hidden from the feed, and a blocked member gets
404 (no leak) on the blocker's post/comments/likes. Private posts
are readable by their author (and owner). Like/comment create
notifications for the post author. Scheduled posts are stored in
the author's UserPreference JSON and published when due (lazily, on
feed/scheduled reads, or manually) — the author's own scheduling
action is the approval; nothing posts for anyone else."""

from __future__ import annotations

import datetime as dt
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, notifications, social_safety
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


def _get_post_or_404(db: Session, post_id: str, viewer: m.User | None = None,
                     public_only: bool = True) -> m.Post:
    """Fetch a post the viewer may see. Private posts: author/owner
    only. Blocked either way: 404, indistinguishable from missing."""
    try:
        post = db.get(m.Post, as_uuid(post_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="Post not found")
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    is_author = viewer is not None and post.author_id == viewer.id
    is_owner = viewer is not None and viewer.role == "owner"
    if public_only and not post.is_public and not (is_author or is_owner):
        raise HTTPException(status_code=404, detail="Post not found")
    if viewer is not None and not is_author and not is_owner and \
            social_safety.is_blocked_either(db, viewer.id, post.author_id):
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
    if viewer is not None:
        _publish_due_scheduled(db, viewer)
    query = db.query(m.Post).filter(m.Post.is_public.is_(True))
    if viewer is not None:
        hidden = social_safety.hidden_author_ids(db, viewer.id)
        if hidden:
            query = query.filter(m.Post.author_id.notin_(hidden))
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
    # Credits-everywhere: publishing costs credits
    # ("publish_creation", owner 0), charged only on success.
    # Likes/comments remain free (social safety layer exception).
    credits.precheck(db, user, "publish_creation")
    post = m.Post(author_id=user.id, body=payload.body, media_url=payload.media_url, is_public=payload.is_public)
    db.add(post)
    db.flush()
    credits.spend(db, user, "publish_creation")  # commits post + ledger
    db.refresh(post)
    return _post_out(db, post, user)


@router.get("/posts/{post_id}", response_model=PostOut)
def get_post(post_id: str, db: Session = Depends(get_db), viewer: m.User | None = Depends(get_optional_user)):
    return _post_out(db, _get_post_or_404(db, post_id, viewer), viewer)


@router.patch("/posts/{post_id}", response_model=PostOut)
def update_post(
    post_id: str,
    payload: PostUpdate,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = _get_post_or_404(db, post_id, user, public_only=False)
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
    post = _get_post_or_404(db, post_id, user, public_only=False)
    if post.author_id != user.id and user.role != "owner":
        raise HTTPException(status_code=403, detail="Not your post")
    db.delete(post)
    db.commit()
    return None


@router.post("/posts/{post_id}/like", response_model=LikeOut)
def like_post(post_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = _get_post_or_404(db, post_id, user)
    existing = db.query(m.Like).filter(m.Like.post_id == post.id, m.Like.user_id == user.id).first()
    if not existing:
        db.add(m.Like(post_id=post.id, user_id=user.id))
        post.likes_count = (post.likes_count or 0) + 1
        db.commit()
        db.refresh(post)
        if post.author_id != user.id:
            notifications.notify(
                db, post.author_id, type="like", title="New like",
                body=f"{user.name or 'Someone'} liked your post.")
    return LikeOut(liked=True, likes_count=post.likes_count)


@router.delete("/posts/{post_id}/like", response_model=LikeOut)
def unlike_post(post_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = _get_post_or_404(db, post_id, user, public_only=False)
    existing = db.query(m.Like).filter(m.Like.post_id == post.id, m.Like.user_id == user.id).first()
    if existing:
        db.delete(existing)
        post.likes_count = max((post.likes_count or 1) - 1, 0)
        db.commit()
        db.refresh(post)
    return LikeOut(liked=False, likes_count=post.likes_count)


@router.get("/posts/{post_id}/comments", response_model=list[CommentOut])
def list_comments(post_id: str, db: Session = Depends(get_db),
                  limit: int = Query(default=50, le=200),
                  offset: int = Query(default=0, ge=0),
                  viewer: m.User | None = Depends(get_optional_user)):
    post = _get_post_or_404(db, post_id, viewer)
    query = db.query(m.Comment).filter(m.Comment.post_id == post.id)
    if viewer is not None:
        hidden = social_safety.hidden_author_ids(db, viewer.id)
        if hidden:
            query = query.filter(m.Comment.author_id.notin_(hidden))
    comments = (
        query.order_by(m.Comment.created_at.asc())
        .offset(offset).limit(limit).all()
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
    post = _get_post_or_404(db, post_id, user)
    comment = m.Comment(post_id=post.id, author_id=user.id, text=payload.text)
    post.comments_count = (post.comments_count or 0) + 1
    db.add(comment)
    db.commit()
    db.refresh(comment)
    if post.author_id != user.id:
        notifications.notify(
            db, post.author_id, type="comment", title="New comment",
            body=f"{user.name or 'Someone'} commented on your post.")
    item = CommentOut.model_validate(comment)
    item.author_name = user.name
    return item


@router.delete("/posts/{post_id}/comments/{comment_id}",
               status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(post_id: str, comment_id: str,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Delete your own comment (post author / owner may also remove)."""
    post = _get_post_or_404(db, post_id, user, public_only=False)
    try:
        comment = db.get(m.Comment, as_uuid(comment_id))
    except ValueError:
        comment = None
    if comment is None or comment.post_id != post.id:
        raise HTTPException(status_code=404, detail="Comment not found")
    if (comment.author_id != user.id and post.author_id != user.id
            and user.role != "owner"):
        raise HTTPException(status_code=403, detail="Not your comment")
    db.delete(comment)
    post.comments_count = max((post.comments_count or 1) - 1, 0)
    db.commit()
    return None


# ---------------------------------------------------------- scheduled posts
class ScheduledPostIn(BaseModel):
    body: str = Field(min_length=1, max_length=5000)
    media_url: str | None = None
    is_public: bool = True
    scheduled_for: str  # ISO datetime


def _scheduled_prefs(db: Session, user: m.User):
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user.id).first())
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
        db.commit()
        db.refresh(row)
    if not isinstance(row.preferences, dict):
        row.preferences = {}
    return row


def _save_scheduled(db: Session, row, items: list) -> None:
    prefs = dict(row.preferences or {})
    prefs["scheduled_posts"] = items
    row.preferences = prefs
    db.commit()


def _publish_due_scheduled(db: Session, user: m.User) -> list[str]:
    """Publish this member's due scheduled posts (their own approval
    was given at schedule time). Returns published post ids."""
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user.id).first())
    if row is None or not isinstance(row.preferences, dict):
        return []
    items = list(row.preferences.get("scheduled_posts", []))
    if not items:
        return []
    now = dt.datetime.now(dt.timezone.utc)
    published, remaining = [], []
    for item in items:
        try:
            when = dt.datetime.fromisoformat(
                str(item.get("scheduled_for")).replace("Z", "+00:00"))
            if when.tzinfo is None:
                when = when.replace(tzinfo=dt.timezone.utc)
        except (ValueError, TypeError):
            remaining.append(item)
            continue
        if item.get("status") == "scheduled" and when <= now:
            post = m.Post(author_id=user.id, body=item.get("body") or "",
                          media_url=item.get("media_url"),
                          is_public=bool(item.get("is_public", True)))
            db.add(post)
            db.flush()
            published.append(str(post.id))
        else:
            remaining.append(item)
    if published:
        _save_scheduled(db, row, remaining)
    return published


@router.post("/scheduled-posts", status_code=status.HTTP_201_CREATED)
def schedule_post(payload: ScheduledPostIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    try:
        when = dt.datetime.fromisoformat(
            payload.scheduled_for.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=422,
                            detail="scheduled_for must be an ISO datetime")
    if when.tzinfo is None:
        when = when.replace(tzinfo=dt.timezone.utc)
    # Charged once at schedule time ("publish_creation"); the later
    # auto/manual publish of this scheduled post is not charged again.
    credits.precheck(db, user, "publish_creation")
    row = _scheduled_prefs(db, user)
    items = list((row.preferences or {}).get("scheduled_posts", []))
    item = {"id": uuid.uuid4().hex, "body": payload.body,
            "media_url": payload.media_url, "is_public": payload.is_public,
            "scheduled_for": when.isoformat(), "status": "scheduled"}
    items.append(item)
    _save_scheduled(db, row, items)
    credits.spend(db, user, "publish_creation")
    published = _publish_due_scheduled(db, user)
    if published:
        item = {**item, "status": "published", "post_id": published[-1]}
    return item


@router.get("/scheduled-posts")
def list_scheduled_posts(user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    _publish_due_scheduled(db, user)
    row = _scheduled_prefs(db, user)
    return {"scheduled_posts":
            list((row.preferences or {}).get("scheduled_posts", []))}


@router.delete("/scheduled-posts/{scheduled_id}")
def cancel_scheduled_post(scheduled_id: str,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    row = _scheduled_prefs(db, user)
    items = list((row.preferences or {}).get("scheduled_posts", []))
    kept = [i for i in items if i.get("id") != scheduled_id]
    if len(kept) == len(items):
        raise HTTPException(status_code=404, detail="Scheduled post not found")
    _save_scheduled(db, row, kept)
    return {"cancelled": scheduled_id}


@router.post("/scheduled-posts/{scheduled_id}/publish")
def publish_scheduled_now(scheduled_id: str,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Publish one of your scheduled posts right now."""
    row = _scheduled_prefs(db, user)
    items = list((row.preferences or {}).get("scheduled_posts", []))
    item = next((i for i in items if i.get("id") == scheduled_id), None)
    if item is None:
        raise HTTPException(status_code=404, detail="Scheduled post not found")
    post = m.Post(author_id=user.id, body=item.get("body") or "",
                  media_url=item.get("media_url"),
                  is_public=bool(item.get("is_public", True)))
    db.add(post)
    db.commit()
    db.refresh(post)
    _save_scheduled(db, row, [i for i in items if i.get("id") != scheduled_id])
    return _post_out(db, post, user)


def publish_due_for_all(db: Session) -> dict:
    """Cron entry: publish every member's due scheduled posts.
    Each post was explicitly scheduled (approved) by its author."""
    published = 0
    users = (db.query(m.User)
             .join(m.UserPreference,
                   m.UserPreference.user_id == m.User.id).all())
    for user in users:
        published += len(_publish_due_scheduled(db, user))
    return {"ok": True, "published": published}
