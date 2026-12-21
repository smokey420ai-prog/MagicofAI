"""V11.0 systems API (Dec 13, 2026 — continue-build 9).

- AI Network (Part III): ``GET /v1/ai-network`` overview + node
  registry (owner-only nodes never returned to members),
  ``POST /v1/ai-network/route`` capability routing with explanation,
  ``POST/GET /v1/ai-network/messages`` agent-to-agent broker,
  ``POST /v1/ai-network/collaborate`` collaboration patterns (real
  model calls), ``GET /v1/ai-network/traces`` own traces.
  Owner control: ``POST /v1/ai-network/owner/nodes/{slug}/status``
  (pause/quarantine/enable), ``.../health``, kill switch.
- Agent Maker (§15): ``/v1/my-agents`` CRUD + pause/stop + chat +
  history; templates at ``GET /v1/my-agents/templates``.
- Personal Memory (§16): ``/v1/my-memory`` CRUD + search + export.
- Learning Studio (§37): ``/v1/learning-sets`` generate/list/attempt
  + ``GET /v1/learning-sets/progress``.
- Phone Studio (§38): ``GET /v1/phone/themes`` +
  ``POST /v1/phone/themes/{pack}/apply``.

Tier gates server-side via core/plans; cross-user ids 404.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import agent_yaml, builder_team, plans, speech, v11, workforce_talk
from core.deps import get_db
from core.security import get_current_user, require_owner

router = APIRouter(tags=["v11"])


# --------------------------------------------------------------- AI Network
class RouteIn(BaseModel):
    capability: str
    preferred_slug: str | None = None


class MessageIn(BaseModel):
    sender: str = Field(default="you", max_length=160)
    recipient: str = Field(min_length=1, max_length=160)
    capability: str = "reasoning"
    summary: str = Field(min_length=1, max_length=2000)
    approval_required: bool = False


class CollaborateIn(BaseModel):
    goal: str = Field(min_length=3, max_length=2000)
    pattern: str = "sequential"


class NodeStatusIn(BaseModel):
    status: str


class KillSwitchIn(BaseModel):
    on: bool


@router.get("/v1/ai-network")
def ai_network_overview(user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return v11.network_overview(db, user)


@router.post("/v1/ai-network/route")
def ai_network_route(payload: RouteIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return v11.route_capability(db, user, payload.capability, payload.preferred_slug)


@router.post("/v1/ai-network/messages", status_code=201)
def ai_network_send(payload: MessageIn, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return v11.send_message(db, user, sender=payload.sender, recipient=payload.recipient,
                            capability=payload.capability, summary=payload.summary,
                            approval_required=payload.approval_required)


@router.get("/v1/ai-network/messages")
def ai_network_messages(user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return {"messages": v11.my_messages(db, user)}


@router.post("/v1/ai-network/collaborate")
def ai_network_collaborate(payload: CollaborateIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return v11.collaborate(db, user, payload.goal, payload.pattern)


@router.get("/v1/ai-network/traces")
def ai_network_traces(user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_network")
    return {"traces": v11.my_traces(db, user)}


@router.post("/v1/ai-network/owner/nodes/{slug}/status")
def ai_network_owner_node_status(slug: str, payload: NodeStatusIn,
                                 _owner: m.User = Depends(require_owner),
                                 db: Session = Depends(get_db)):
    return v11.owner_set_node_status(db, slug, payload.status)


@router.post("/v1/ai-network/owner/nodes/{slug}/health")
def ai_network_owner_node_health(slug: str, _owner: m.User = Depends(require_owner),
                                 db: Session = Depends(get_db)):
    return v11.owner_health_check(db, slug)


@router.post("/v1/ai-network/owner/eval")
def ai_network_owner_eval(owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    """Golden-prompt intelligence eval (owner-only; spends real calls)."""
    return v11.owner_run_eval(db, owner)


@router.post("/v1/ai-network/owner/kill-switch")
def ai_network_owner_kill_switch(payload: KillSwitchIn,
                                 _owner: m.User = Depends(require_owner),
                                 db: Session = Depends(get_db)):
    return {"kill_switch_on": v11.set_kill_switch(db, payload.on)}


# --------------------------------------------------------------- Agent Maker
class AgentIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    template: str = "researcher"
    role: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    personality: str | None = Field(default=None, max_length=200)
    instructions: str = Field(min_length=1, max_length=4000)
    skills: list[str] = []
    memory_scope: str = "agent_private"
    autonomy_mode: str = "ask_first"


class AgentPatchIn(BaseModel):
    name: str | None = None
    role: str | None = None
    description: str | None = None
    personality: str | None = None
    instructions: str | None = None
    skills: list[str] | None = None
    memory_scope: str | None = None
    autonomy_mode: str | None = None


class AgentStatusIn(BaseModel):
    status: str


class AgentChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


@router.get("/v1/my-agents/templates")
def my_agent_templates(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return {"templates": [{"id": k, "label": v[0], "description": v[1]}
                          for k, v in v11.AGENT_TEMPLATES.items()]}


@router.get("/v1/my-agents")
def my_agents_list(user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return {"agents": [v11.agent_out(a) for a in v11.my_agents(db, user)],
            "limit": plans.limits_for_tier(plans.get_user_tier(db, user)).get("member_agents_limit"),
            "runs_today": v11.agent_runs_today(db, user),
            "credits": {"create": 10, "chat": 5}}


@router.post("/v1/my-agents", status_code=201)
def my_agents_create(payload: AgentIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return v11.create_member_agent(db, user, payload.model_dump())


@router.patch("/v1/my-agents/{agent_id}")
def my_agents_update(agent_id: str, payload: AgentPatchIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return v11.update_member_agent(db, user, agent_id, payload.model_dump(exclude_none=True))


@router.post("/v1/my-agents/{agent_id}/status")
def my_agents_status(agent_id: str, payload: AgentStatusIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return v11.set_agent_status(db, user, agent_id, payload.status)


@router.delete("/v1/my-agents/{agent_id}")
def my_agents_delete(agent_id: str, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return v11.delete_member_agent(db, user, agent_id)


@router.post("/v1/my-agents/{agent_id}/chat")
def my_agents_chat(agent_id: str, payload: AgentChatIn,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return v11.chat_with_agent(db, user, agent_id, payload.message)


@router.get("/v1/my-agents/{agent_id}/history")
def my_agents_history(agent_id: str, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    plans.require_feature(db, user, "member_agents")
    return {"messages": v11.agent_history(db, user, agent_id)}


# --------------------------------------------------------- Assistant Maker
# Users build their own assistants (Dec 21, 2026). Same private storage
# as Agent Maker, separate templates/caps/feature. Credits: create 10,
# chat 2 (tier rates apply); owner free/unlimited.
@router.get("/v1/my-assistants/templates")
def my_assistant_templates(user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return {"templates": [{"id": k, "label": v[0], "description": v[1]}
                          for k, v in v11.ASSISTANT_TEMPLATES.items()],
            "credits": {"create": 10, "chat": 2}}


@router.get("/v1/my-assistants")
def my_assistants_list(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return {"assistants": [v11.agent_out(a) for a in v11.my_assistants(db, user)],
            "limit": plans.limits_for_tier(plans.get_user_tier(db, user)).get("member_assistants_limit"),
            "runs_today": v11.agent_runs_today(db, user),
            "credits": {"create": 10, "chat": 2}}


@router.post("/v1/my-assistants", status_code=201)
def my_assistants_create(payload: AgentIn, user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return v11.create_member_assistant(db, user, payload.model_dump())


@router.patch("/v1/my-assistants/{agent_id}")
def my_assistants_update(agent_id: str, payload: AgentPatchIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return v11.update_member_agent(db, user, agent_id,
                                   payload.model_dump(exclude_none=True), kind="assistant")


@router.post("/v1/my-assistants/{agent_id}/status")
def my_assistants_status(agent_id: str, payload: AgentStatusIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return v11.set_agent_status(db, user, agent_id, payload.status, kind="assistant")


@router.delete("/v1/my-assistants/{agent_id}")
def my_assistants_delete(agent_id: str, user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return v11.delete_member_agent(db, user, agent_id, kind="assistant")


@router.post("/v1/my-assistants/{agent_id}/chat")
def my_assistants_chat(agent_id: str, payload: AgentChatIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return v11.chat_with_agent(db, user, agent_id, payload.message, kind="assistant")


@router.get("/v1/my-assistants/{agent_id}/history")
def my_assistants_history(agent_id: str, user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    plans.require_feature(db, user, "assistant_maker")
    return {"messages": v11.agent_history(db, user, agent_id, kind="assistant")}


# ----------------------------------------------------------- Personal Memory
class MemoryIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=4000)
    category: str = "general"
    pinned: bool = False


class MemoryPatchIn(BaseModel):
    title: str | None = None
    content: str | None = None
    category: str | None = None
    pinned: bool | None = None
    enabled: bool | None = None


@router.get("/v1/my-memory")
def my_memory_list(q: str | None = Query(default=None),
                   category: str | None = Query(default=None),
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    plans.require_feature(db, user, "personal_memory")
    return {"items": v11.list_memory(db, user, q, category),
            "categories": list(m.MEMORY_CATEGORIES)}


@router.post("/v1/my-memory", status_code=201)
def my_memory_create(payload: MemoryIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "personal_memory")
    return v11.create_memory(db, user, payload.model_dump())


@router.get("/v1/my-memory/export")
def my_memory_export(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "personal_memory")
    return v11.export_memory(db, user)


@router.patch("/v1/my-memory/{item_id}")
def my_memory_update(item_id: str, payload: MemoryPatchIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "personal_memory")
    return v11.update_memory(db, user, item_id, payload.model_dump(exclude_none=True))


@router.delete("/v1/my-memory/{item_id}")
def my_memory_delete(item_id: str, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "personal_memory")
    return v11.delete_memory(db, user, item_id)


# ------------------------------------------------------------ Learning Studio
class LearningSetIn(BaseModel):
    kind: str = "flashcards"
    topic: str = Field(min_length=1, max_length=300)
    level: str = "beginner"
    count: int = Field(default=8, ge=3, le=20)


class AttemptIn(BaseModel):
    answers: list[int]


@router.get("/v1/learning-sets")
def learning_sets_list(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    plans.require_feature(db, user, "learning_sets")
    return {"sets": v11.list_learning_sets(db, user),
            "progress": v11.learning_progress(db, user)}


@router.post("/v1/learning-sets", status_code=201)
def learning_sets_create(payload: LearningSetIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    plans.require_feature(db, user, "learning_sets")
    return v11.generate_learning_set(db, user, payload.kind, payload.topic,
                                     payload.level, payload.count)


@router.get("/v1/learning-sets/progress")
def learning_sets_progress(user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    plans.require_feature(db, user, "learning_sets")
    return v11.learning_progress(db, user)


@router.post("/v1/learning-sets/{set_id}/attempt")
def learning_sets_attempt(set_id: str, payload: AttemptIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    plans.require_feature(db, user, "learning_sets")
    return v11.attempt_quiz(db, user, set_id, payload.answers)


# --------------------------------------------------------------- Phone Studio
@router.get("/v1/phone/themes")
def phone_themes(user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "phone_themes")
    return {"themes": v11.theme_packs()}


@router.post("/v1/phone/themes/{pack_id}/apply")
def phone_theme_apply(pack_id: str, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    plans.require_feature(db, user, "phone_themes")
    return v11.apply_theme_pack(db, user, pack_id)


# ------------------------------------------- Builder team (owner-only)
class BuilderTaskIn(BaseModel):
    role_key: str
    title: str = Field(min_length=1, max_length=255)
    detail: str = Field(default="", max_length=2000)
    kind: str = "proposal"
    priority: int = 1
    payload: dict | None = None


class BuilderStatusIn(BaseModel):
    status: str


@router.get("/v1/owner/builder-team")
def builder_team_overview(_owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    return builder_team.team_overview(db)


@router.post("/v1/owner/builder-team/tasks", status_code=201)
def builder_team_assign(payload: BuilderTaskIn,
                        _owner: m.User = Depends(require_owner),
                        db: Session = Depends(get_db)):
    return builder_team.assign_task(db, payload.role_key, payload.title,
                                    payload.detail, payload.kind, payload.priority,
                                    payload=payload.payload)


@router.post("/v1/owner/builder-team/tasks/{task_id}/run")
def builder_team_run(task_id: str, owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    return builder_team.run_task(db, owner, task_id)


@router.post("/v1/owner/builder-team/tasks/{task_id}/status")
def builder_team_task_status(task_id: str, payload: BuilderStatusIn,
                             _owner: m.User = Depends(require_owner),
                             db: Session = Depends(get_db)):
    return builder_team.set_task_status(db, task_id, payload.status)


@router.post("/v1/owner/builder-team/agents/{role_key}/status")
def builder_team_agent_status(role_key: str, payload: BuilderStatusIn,
                              _owner: m.User = Depends(require_owner),
                              db: Session = Depends(get_db)):
    return builder_team.set_agent_status(db, role_key, payload.status)


@router.post("/v1/owner/builder-team/cycle")
def builder_team_cycle(owner: m.User = Depends(require_owner),
                       db: Session = Depends(get_db)):
    """Run one ongoing-duty cycle for the whole team."""
    return builder_team.run_cycle(db, owner)


# ------------------------------------------- Agent Workforce (owner-only)
@router.get("/v1/owner/workforce")
def workforce_overview(_owner: m.User = Depends(require_owner),
                       db: Session = Depends(get_db)):
    """Roster + task board + risk policy + pre-approval status."""
    return builder_team.workforce_overview(db)


@router.post("/v1/owner/workforce/run-now")
def workforce_run_now(owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db)):
    """Run one cycle for the whole workforce right now."""
    return builder_team.run_cycle(db, owner)


# --- Cycle 3: Core Scanner / Core Maker / self-evolving / coding agents
@router.post("/v1/owner/core-scanner/run")
def core_scanner_run(owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    """Unified detector scan + registry audit; findings routed to
    Approval Buttons / workforce fix-proposal tasks. Owner-only."""
    from core import core_scanner
    return core_scanner.run_core_scan(db, owner)


@router.get("/v1/owner/core-scanner/registry")
def core_scanner_registry(_owner: m.User = Depends(require_owner)):
    from core import core_scanner
    return core_scanner.registry_audit()


class CoreMakerIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    domain: str = Field(default="", max_length=120)
    method: str = Field(default="", max_length=300)


@router.post("/v1/owner/core-maker/stage", status_code=201)
def core_maker_stage(payload: CoreMakerIn,
                     owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    """Scaffold a new brain core + tests, staged as a proposal on the
    Approval board. Nothing live until approved + applied."""
    from core import core_maker
    from fastapi import HTTPException
    try:
        return core_maker.stage_new_core(db, owner, payload.name,
                                         payload.domain, payload.method)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/v1/owner/self-evolving/run")
def self_evolving_run(owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db)):
    """Eval-driven evolution cycle: evals + core scan + decision
    lessons + memory-bank consolidation. Owner-only."""
    from core import self_evolving
    return self_evolving.run_evolution_cycle(db, owner)


@router.get("/v1/owner/coding-agents/routing")
def coding_agents_routing(_owner: m.User = Depends(require_owner)):
    """Quality-ranked FREE code-model routing (spend-safe)."""
    from core import coding_agents
    return coding_agents.code_model_routing()


class CodeReviewIn(BaseModel):
    files: list[dict] = Field(default_factory=list, max_length=50)


@router.post("/v1/owner/coding-agents/review")
def coding_agents_review(payload: CodeReviewIn,
                         _owner: m.User = Depends(require_owner)):
    from core import coding_agents
    return coding_agents.review_patch(payload.files)


@router.get("/v1/owner/workforce/agents.yaml")
def workforce_agents_yaml(_owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    """Talkd-style YAML export of workforce agent definitions."""
    from fastapi.responses import PlainTextResponse
    return PlainTextResponse(agent_yaml.export_yaml(db),
                             media_type="application/yaml")


class AgentYamlIn(BaseModel):
    yaml_text: str = Field(min_length=1, max_length=100_000)


@router.post("/v1/owner/workforce/agents.yaml/import")
def workforce_agents_yaml_import(payload: AgentYamlIn,
                                 _owner: m.User = Depends(require_owner),
                                 db: Session = Depends(get_db)):
    """Validate agent-definition YAML (definitions only, nothing runs)."""
    return agent_yaml.import_yaml(db, payload.yaml_text)


@router.post("/v1/owner/workforce/tasks", status_code=201)
def workforce_assign(payload: BuilderTaskIn,
                     _owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    return builder_team.assign_task(db, payload.role_key, payload.title,
                                    payload.detail, payload.kind, payload.priority,
                                    payload=payload.payload)


class WorkforceTalkIn(BaseModel):
    text: str | None = Field(default=None, max_length=4000)
    audio_b64: str | None = None
    filename: str = "audio.webm"
    confirm: bool = False
    pending_confirmation: dict | None = None
    speak: bool = True


@router.post("/v1/owner/workforce/{role_key}/talk")
def workforce_talk_endpoint(role_key: str, payload: WorkforceTalkIn,
                            owner: m.User = Depends(require_owner),
                            db: Session = Depends(get_db)):
    """Speech-to-speech with one workforce agent (owner-only).

    Text or audio in; reply in role with task/status context, spoken
    in the agent's voice preset. Voice approve/reject returns
    pending_confirmation and executes only on confirm=true; money and
    credentials are never handled by voice."""
    return workforce_talk.talk(
        db, owner, role_key, text=payload.text, audio_b64=payload.audio_b64,
        filename=payload.filename, confirm=payload.confirm,
        pending_confirmation=payload.pending_confirmation,
        speak_reply=payload.speak)


# ------------------------------------------------- Speech for everyone
class SpeakIn(BaseModel):
    speaker: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1, max_length=1000)


class SpeechToSpeechIn(BaseModel):
    speaker: str = Field(min_length=1, max_length=120)
    audio_b64: str | None = None
    transcript: str | None = Field(default=None, max_length=2000)


class VoiceAssignIn(BaseModel):
    speaker: str
    elevenlabs_voice_id: str | None = None
    browser_voice: str | None = None
    rate: float | None = None
    pitch: float | None = None


@router.get("/v1/speech/voices")
def speech_voices(user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    return speech.voice_catalog(db, user)


@router.post("/v1/speech/speak")
def speech_speak(payload: SpeakIn, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "voice_studio_basic")
    return speech.speak(db, user, payload.speaker, payload.text)


@router.post("/v1/speech/speech-to-speech")
def speech_to_speech(payload: SpeechToSpeechIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "voice_studio_basic")
    return speech.speech_to_speech(db, user, payload.speaker,
                                   payload.audio_b64, payload.transcript)


@router.post("/v1/owner/speech/assign")
def speech_assign(payload: VoiceAssignIn,
                  _owner: m.User = Depends(require_owner),
                  db: Session = Depends(get_db)):
    return speech.assign_voice(db, payload.speaker, payload.elevenlabs_voice_id,
                               payload.browser_voice, payload.rate, payload.pitch)


# ------------------------------------- LinkedIn free-AI tools (hardwired)
class FinetuneRecipeIn(BaseModel):
    tool: str = "unsloth"
    base_model: str = "unsloth/Llama-3.2-3B-Instruct"
    dataset: str = "magic-of-ai-export.jsonl"
    epochs: int = 3


@router.post("/v1/tools/finetune-recipe")
def finetune_recipe(payload: FinetuneRecipeIn,
                    _user: m.User = Depends(get_current_user)):
    """Unsloth/Axolotl fine-tune recipe generator (exportable config;
    training needs a cloud GPU — labelled, never faked)."""
    from core import linkedin_tools
    try:
        return linkedin_tools.finetune_recipe(
            payload.tool, payload.base_model, payload.dataset, payload.epochs)
    except ValueError as exc:
        from fastapi import HTTPException
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/v1/tools/openwebui-config")
def openwebui_config(_user: m.User = Depends(get_current_user)):
    from core import linkedin_tools
    return linkedin_tools.openwebui_config()


class AnalyticsQueryIn(BaseModel):
    question: str = Field(min_length=1, max_length=500)


@router.post("/v1/owner/tools/analytics-query")
def owner_analytics_query(payload: AnalyticsQueryIn,
                          _owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    """MindsDB-pattern owner analytics over Magic of AI's own DB."""
    from core import linkedin_tools
    return linkedin_tools.analytics_query(db, payload.question)


# --------------------------------- Real studios (epic pass, no demos)
class StudioImageIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    style: str = "cinematic-realistic"
    kind: str = "studio_image"  # studio_image|cartoon_frame|storyboard|cgi_frame
    aspect: str = "4:3"  # 1:1|4:3|16:9|9:16 (Cycle 3 studio controls)
    negative_prompt: str = Field(default="", max_length=300)


@router.post("/v1/studios/image", status_code=201)
def studio_image(payload: StudioImageIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Real image generation (FLUX -> Pollinations -> AI Horde free
    chain) for Image/Cartoon/Video-storyboard/CGI studios. Saved to
    Universe. No simulated renders."""
    from core import styles as _styles
    from core.wallpapers import _fetch_image
    style_id = payload.style if _styles.is_valid_preset(payload.style) else "cinematic-realistic"
    kind = payload.kind if payload.kind in (
        "studio_image", "cartoon_frame", "storyboard", "cgi_frame") else "studio_image"
    prompt = _styles.prompt_for(style_id, payload.prompt)
    if payload.negative_prompt.strip():
        prompt = f"{prompt}. Avoid: {payload.negative_prompt.strip()}"
    sizes = {"1:1": (1024, 1024), "4:3": (1024, 768),
             "16:9": (1280, 720), "9:16": (720, 1280)}
    aspect = payload.aspect if payload.aspect in sizes else "4:3"
    width, height = sizes[aspect]
    image_bytes, content_type, url, provider, license_ = _fetch_image(prompt, width, height)
    row = m.AiCreation(
        user_id=user.id, kind=kind, title=payload.prompt[:200],
        prompt=prompt[:2000], style=style_id, aspect=aspect,
        width=width, height=height, provider=provider, provider_url=url,
        license=license_, content_type=content_type, image_bytes=image_bytes,
        meta={"studio": kind})
    db.add(row); db.commit(); db.refresh(row)
    return {"creation_id": str(row.id), "provider": provider, "style": style_id,
            "aspect": aspect, "width": width, "height": height,
            "image_url": f"/v1/makers/creations/{row.id}/image",
            "in_universe": True}


class StudioStoryIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=1000)
    genre: str = "fantasy"
    length: str = "short"  # flash|short|chapter (Cycle 3)


@router.post("/v1/studios/story", status_code=201)
def studio_story(payload: StudioStoryIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Real story generation via the free model gateway, saved to
    Universe. Honest stub label only if no model is connected."""
    from core import gateway as _gw
    words = {"flash": "200-350", "short": "600-900",
             "chapter": "1400-2000"}.get(payload.length, "600-900")
    genre = payload.genre.strip()[:40] or "fantasy"
    prompt = (f"Write a {genre} story ({words} words) with a "
              f"title, beginning, middle and end. Premise: {payload.prompt}")
    try:
        result = _gw.route_job(db, user, job_type="chat", tier="standard",
                               prompt=prompt)
    except _gw.GatewayError as exc:
        raise _gw.to_http_error(exc)
    text = (result.get("output") or "").strip()
    if not text:
        from fastapi import HTTPException
        raise HTTPException(status_code=503,
                            detail="No AI text model connected yet — nothing was faked.")
    row = m.AiCreation(
        user_id=user.id, kind="studio_story", title=payload.prompt[:200],
        prompt=payload.prompt, style=payload.genre, provider="gateway",
        license="Generated in Magic of AI — yours to use.",
        text_content=text, meta={"stub": bool(result.get("stub"))})
    db.add(row); db.commit(); db.refresh(row)
    return {"creation_id": str(row.id), "story": text,
            "stub": bool(result.get("stub")), "in_universe": True}


# -------------------------------------- Real direct messages (no demos)
def _dm_title(a, b) -> str:
    lo, hi = sorted([str(a), str(b)])
    return f"dm:{lo}:{hi}"


@router.get("/v1/messages/conversations")
def dm_conversations(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    rows = (db.query(m.Conversation)
            .filter(m.Conversation.title.like(f"%{user.id}%"))
            .order_by(m.Conversation.updated_at.desc()).limit(50).all())
    out = []
    for conv in rows:
        parts = (conv.title or "").split(":")
        if len(parts) != 3 or str(user.id) not in parts[1:]:
            continue
        other_id = parts[1] if parts[2] == str(user.id) else parts[2]
        from core.ids import as_uuid as _as_uuid
        other = db.query(m.User).filter(m.User.id == _as_uuid(other_id)).first()
        last = (db.query(m.Message)
                .filter(m.Message.conversation_id == conv.id)
                .order_by(m.Message.created_at.desc()).first())
        out.append({"id": str(conv.id),
                    "with": {"id": other_id,
                             "name": (other.display_name or other.name or other.username) if other else "Creator",
                             "username": other.username if other else None},
                    "last_message": last.content[:120] if last else None,
                    "updated_at": conv.updated_at.isoformat() if conv.updated_at else None})
    return {"conversations": out}


class DmSendIn(BaseModel):
    to_username: str = Field(min_length=1, max_length=80)
    content: str = Field(min_length=1, max_length=4000)


@router.post("/v1/messages", status_code=201)
def dm_send(payload: DmSendIn, user: m.User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    from core import social_safety
    other = (db.query(m.User)
             .filter(m.User.username == payload.to_username.strip().lstrip("@"))
             .first())
    if other is None or other.id == user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="User not found")
    if social_safety.is_blocked_either(db, user.id, other.id):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="User not found")
    title = _dm_title(user.id, other.id)
    conv = db.query(m.Conversation).filter(m.Conversation.title == title).first()
    if conv is None:
        conv = m.Conversation(title=title)
        db.add(conv); db.flush()
    msg = m.Message(conversation_id=conv.id, sender_id=user.id,
                    content=payload.content.strip())
    db.add(msg); db.commit(); db.refresh(msg)
    return {"id": str(msg.id), "conversation_id": str(conv.id),
            "content": msg.content,
            "created_at": msg.created_at.isoformat() if msg.created_at else None}


@router.get("/v1/messages/conversations/{conversation_id}")
def dm_thread(conversation_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    from core.ids import as_uuid
    try:
        cid = as_uuid(conversation_id)
    except ValueError:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Conversation not found")
    conv = db.query(m.Conversation).filter(m.Conversation.id == cid).first()
    if conv is None or str(user.id) not in (conv.title or ""):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Conversation not found")
    rows = (db.query(m.Message).filter(m.Message.conversation_id == cid)
            .order_by(m.Message.created_at.asc()).limit(200).all())
    return {"messages": [{"id": str(r.id), "sender_id": str(r.sender_id),
                          "mine": r.sender_id == user.id, "content": r.content,
                          "created_at": r.created_at.isoformat() if r.created_at else None}
                         for r in rows]}
