"""Blueprint 3-cycle upgrade (Dec 20, 2026): A foundations,
B creative universe, C business/owner/NEXUS. Deterministic real
engines behind /blueprint/cycle-* endpoints. Canonical: pricing/
payouts unchanged, no refunds, Stripe only, cloud/free, owner-only
brain, excluded providers never selected."""
from __future__ import annotations
import re
from . import blueprint as bp

# ---------- Cycle A: foundations ----------
TRANSITIONS={
 "created":["analyzing","cancelled"],"analyzing":["planned","blocked","cancelled"],
 "planned":["awaiting_approval","queued","cancelled"],
 "awaiting_approval":["queued","cancelled"],"queued":["running","blocked","cancelled"],
 "running":["reviewing","blocked","failed","cancelled"],
 "reviewing":["completed","needs_revision","failed"],
 "needs_revision":["queued","cancelled"],"blocked":["queued","cancelled"],
 "failed":["queued","cancelled"],"completed":[],"cancelled":[]}
def task_transition(current:str,target:str,execution_started:bool=False)->dict:
    if current not in TRANSITIONS or target not in TRANSITIONS:
        raise ValueError("unknown task state")
    if target=="running" and not execution_started:
        raise ValueError("running requires real execution started — a plan is not execution")
    if target not in TRANSITIONS[current]:
        raise ValueError(f"illegal transition {current} -> {target}")
    return {"from":current,"to":target,"allowed_next":TRANSITIONS[target],
            "terminal":target in ("completed","cancelled")}

def skill_gate(skill:dict,target:str)->dict:
    """Lifecycle gate: a skill reaches published only with spec+tests+
    review+approval evidence; never auto-available to customers."""
    cur=skill.get("status","proposed")
    if cur not in bp.SKILL_LIFECYCLE or target not in bp.SKILL_LIFECYCLE:
        raise ValueError("unknown lifecycle state")
    if bp.SKILL_LIFECYCLE.index(target)!=bp.SKILL_LIFECYCLE.index(cur)+1:
        raise ValueError("lifecycle moves one step at a time")
    req={"specified":["inputs","outputs","permissions","failure_cases"],
         "built":["implementation"],"tested":["tests_passed"],
         "reviewed":["reviewer"],"approved":["owner_approval"],
         "published":["audience"],"monitored":["metrics"],"retired":["replacement_or_reason"]}
    missing=[r for r in req.get(target,[]) if not skill.get(r)]
    if missing: raise ValueError(f"missing evidence for {target}: {missing}")
    return {"skill":skill.get("name"),"from":cur,"to":target,"evidence_ok":True}

_EXCLUDED={p.lower() for p in bp.CANONICAL["excluded_providers"]}
def select_model(models:list[dict],need:dict)->dict:
    """Capability-based Motherboard selection: free only, excluded
    providers rejected, privacy/license/modality/context filtered,
    scored by measured latency+quality (never brand assumption)."""
    modality=need.get("modality","text"); min_ctx=need.get("min_context",0)
    privacy=need.get("privacy","standard")
    scored=[];rejected=[]
    for m in models:
        prov=str(m.get("provider",""))
        why=None
        if prov.lower() in _EXCLUDED: why="excluded provider (canonical)"
        elif m.get("price_per_1k",0): why="paid — free only, no spending"
        elif modality not in m.get("modalities",["text"]): why=f"no {modality} modality"
        elif m.get("context",0)<min_ctx: why="context too small"
        elif privacy=="private" and m.get("trains_on_data"): why="trains on data — private task"
        elif m.get("license")=="non_commercial": why="non-commercial license"
        if why: rejected.append({"model":m.get("model_id"),"provider":prov,"reason":why});continue
        score=round(m.get("quality",0.5)*100-min(m.get("latency_ms",2000)/100,30)
                    +(10 if m.get("tool_calling") and need.get("tools") else 0),2)
        scored.append({**m,"score":score})
    scored.sort(key=lambda x:-x["score"])
    return {"selected":scored[0] if scored else None,"ranked":scored,
            "rejected":rejected,
            "honest_note":None if scored else "No free model meets these needs — capability unavailable, not faked."}

def core_health()->dict:
    by={}
    for c in bp.CORES: by[c["status"]]=by.get(c["status"],0)+1
    score=round(100*(by.get("operational",0)+0.6*by.get("tested",0))/len(bp.CORES),1)
    return {"core_count":len(bp.CORES),"by_status":by,"health_score":score,
            "planned":[c["name"] for c in bp.CORES if c["status"]=="planned"],
            "note":"Planned = GPU catalog-only under cloud-only rule, not a failure."}

# ---------- Cycle B: creative universe ----------
def creative_manifest(project:dict)->dict:
    areas=bp.CREATIVE_PROJECT_AREAS
    present=[a for a in areas if project.get(a) is not None]
    missing=[a for a in areas if a not in present]
    assets=project.get("assets",[])
    bad=[a for a in assets if not all(a.get(k) for k in ("id","owner","type","source"))]
    return {"completeness_pct":round(100*len(present)/len(areas)),
            "present":present,"missing":missing,
            "asset_count":len(assets),"assets_missing_metadata":len(bad),
            "ready_for_production":not bad and "brief" in present and "characters" in present}

def character_package(char:dict)->dict:
    stages=["concept","portrait","full_body","turnaround","expression_sheet",
            "pose_sheet","costume_sheet","environment_ref","model_3d","rigged","animated","voice"]
    done=[s for s in stages if char.get(s)]
    return {"stages":stages,"completed":done,
            "completeness_pct":round(100*len(done)/len(stages)),
            "is_3d_ready":bool(char.get("model_3d")),
            "honest_label":"3D ready" if char.get("model_3d") else
              "portrait/concept only — not 3D ready" if done else "concept only",
            "identity_fields_present":[k for k in ("name","role","personality","motivations","appearance","speaking_style") if char.get(k)]}

def episode_runtime(scenes:list[dict],target_minutes:float=15)->dict:
    """Runtime from dialogue words (~150wpm narration, 130 dialogue),
    action seconds, transitions, credits."""
    total=0.0;rows=[]
    for s in scenes:
        words=len(str(s.get("dialogue","")).split())
        secs=words/130*60+float(s.get("action_seconds",0))+float(s.get("transition_seconds",2))
        rows.append({"scene":s.get("title","scene"),"seconds":round(secs,1),"dialogue_words":words})
        total+=secs
    total+=30  # opening+credits
    mins=total/60
    return {"estimated_minutes":round(mins,2),"target_minutes":target_minutes,
            "scenes":rows,"verdict":"on target" if abs(mins-target_minutes)<=target_minutes*0.15
              else "too short" if mins<target_minutes else "too long",
            "method":"dialogue 130wpm + action + transitions + 30s opening/credits"}

def storyboard(scenes:list[dict])->dict:
    panels=[]
    for i,s in enumerate(scenes,1):
        panels.append({"shot":i,"scene":s.get("title",f"Scene {i}"),
          "camera":s.get("camera","medium shot"),"movement":s.get("movement","static"),
          "characters":s.get("characters",[]),"background":s.get("location","unspecified"),
          "action":s.get("action",""),"dialogue_cue":str(s.get("dialogue",""))[:80],
          "audio_cue":s.get("audio",""),"timing_seconds":s.get("seconds"),
          "status":"planned","reorderable":True,"approvable":True})
    return {"panels":panels,"count":len(panels)}

def game_design_check(g:dict)->dict:
    req=["genre","platform","goals","mechanics","controls","progression","levels","characters"]
    missing=[r for r in req if not g.get(r)]
    systems=["save_load","inventory","quests","dialogue","achievements"]
    return {"missing":missing,"systems_present":[s for s in systems if g.get(s)],
            "test_plan":["controls","balance","progression","crashes","save integrity","accessibility","performance"],
            "ready":not missing}

def social_package(post:dict)->dict:
    text=str(post.get("text",""))
    return {"caption":text[:2200],"hashtags":re.findall(r"#\w+",text)[:30],
            "platforms":post.get("platforms",["in_app"]),
            "status":"draft","publish_requires":"owner approval + linked account",
            "ai_label_required":True,
            "rights":{"owner":post.get("owner"),"source":post.get("source","original"),
                      "license":post.get("license","creator-owned")}}

# ---------- Cycle C: business / owner / NEXUS ----------
ORDER_FLOW=["intake","scope_confirmed","quoted","awaiting_payment","paid_verified",
 "in_production","qc_review","delivered","revision_requested","closed"]
def order_transition(current:str,target:str,payment_verified:bool=False)->dict:
    if current not in ORDER_FLOW or target not in ORDER_FLOW:
        raise ValueError("unknown order state")
    if ORDER_FLOW.index(target)!=ORDER_FLOW.index(current)+1 and not (
            current=="delivered" and target=="closed"):
        raise ValueError(f"illegal order transition {current} -> {target}")
    if target=="in_production" and not payment_verified:
        raise ValueError("production starts only after verified Stripe payment webhook")
    if target=="delivered":
        pass  # delivery needs QC pass upstream; payment != delivery
    return {"from":current,"to":target,"all_sales_final":True,
            "note":"No refunds. Payment confirmation is not delivery confirmation."}

def owner_metrics(raw:dict)->dict:
    """Real-record metrics with definitions; money separated, never invented."""
    gross=raw.get("gross_sales_usd",0);fees=raw.get("stripe_fees_usd",0)
    tax=raw.get("tax_collected_usd",0);expenses=raw.get("expenses_usd",0)
    return {"accounts":raw.get("accounts",0),"active_subscribers":raw.get("active_subscribers",0),
      "trial_accounts":raw.get("trial_accounts",0),"active_projects":raw.get("active_projects",0),
      "failed_tasks":raw.get("failed_tasks",0),"open_support_cases":raw.get("open_support_cases",0),
      "money":{"gross_sales_usd":gross,"stripe_fees_usd":fees,"tax_collected_usd":tax,
               "expenses_usd":expenses,"net_operating_usd":round(gross-fees-tax-expenses,2),
               "available_payout_usd":raw.get("available_payout_usd"),
               "source":"verified Stripe records only; pricing/payouts unchanged"},
      "definitions":bp.nexus_status()["analytics_definitions"]}

INCIDENT_FLOW=["detected","classified","isolated","evidence_preserved","notified","recovered","verified","documented"]
def incident_step(current:str,target:str)->dict:
    if current not in INCIDENT_FLOW or target not in INCIDENT_FLOW:
        raise ValueError("unknown incident state")
    if INCIDENT_FLOW.index(target)!=INCIDENT_FLOW.index(current)+1:
        raise ValueError("incident steps in order; never skip isolation/verification")
    return {"from":current,"to":target,"next":INCIDENT_FLOW[INCIDENT_FLOW.index(target)+1]
            if target!="documented" else None}

def learning_plan(profile:dict,results:list[dict])->dict:
    """Adaptive: next lesson from demonstrated mastery, weak areas revisited."""
    by={}
    for r in results:
        by.setdefault(r["topic"],[]).append(1 if r.get("correct") else 0)
    mastery={t:round(sum(v)/len(v),2) for t,v in by.items()}
    weak=[t for t,m in mastery.items() if m<0.7]
    strong=[t for t,m in mastery.items() if m>=0.9]
    return {"subject":profile.get("subject"),"mastery":mastery,"weak_areas":weak,
            "next_lesson":(f"Revisit {weak[0]} with easier examples then practice"
                           if weak else "Advance to next topic with harder exercises"),
            "difficulty":"easier" if weak else "harder" if strong else "same",
            "method":"mastery from answers, not pages completed"}

def notification_route(event:str,prefs:dict)->dict:
    cats={"task_completed":"tasks","task_failed":"tasks","payment_verified":"payments",
          "security_alert":"security","agent_status":"agents","project_comment":"projects",
          "support_update":"support","release":"releases"}
    cat=cats.get(event)
    if not cat: raise ValueError("unknown event — notifications come from verified events only")
    enabled=prefs.get(cat,True)
    return {"event":event,"category":cat,"in_app":bool(enabled),
            "email":bool(enabled and prefs.get("email",True)),
            "push":"approval-gated (VAPID credentials) — not sent"}

NOVA_IDEAS=[
 {"cycle":"A","title":"GOD AI Project Timeline","pitch":"Visual task-state timeline for multi-stage projects with approval gates inline.","effort":"medium","impact":"high","risk":"low"},
 {"cycle":"A","title":"Skill Marketplace (owner-approved)","pitch":"Published native skills browsable by tier; lifecycle evidence shown.","effort":"medium","impact":"high","risk":"medium"},
 {"cycle":"B","title":"Continuity Guardian Alerts","pitch":"Warn during writing when a scene contradicts official world/character facts.","effort":"medium","impact":"high","risk":"low"},
 {"cycle":"B","title":"Episode Runtime Director","pitch":"Live runtime meter in TV Studio as scenes/dialogue change vs 15-min target.","effort":"low","impact":"high","risk":"low"},
 {"cycle":"C","title":"Business Delivery Room","pitch":"Customer workspace: scope, progress, QC, files, revisions in one place.","effort":"high","impact":"high","risk":"medium"},
 {"cycle":"C","title":"Learning Mastery Map","pitch":"Visual mastery per topic with adaptive next-lesson path.","effort":"medium","impact":"medium","risk":"low"},
]
CYCLE_APPROVALS=[
 {"title":"Blueprint Cycle A: skill publishing audience policy","risk":"medium",
  "detail":"Which published native skills each tier may run is a product/pricing-adjacent policy. Pricing itself unchanged; approve tier mapping before exposing skill execution beyond owner."},
 {"title":"Blueprint Cycle B: external social publishing accounts","risk":"medium",
  "detail":"Social packages are draft-only. Linking external accounts + publishing needs James's accounts and per-post approval; nothing auto-posts."},
 {"title":"Blueprint Cycle C: business marketplace public launch","risk":"high",
  "detail":"Quote/order engines ready; opening paid business services publicly touches Stripe/tax/support policy. Approve launch scope first; no refunds policy disclosed. Pricing/payouts unchanged."},
]
def cycles_summary():
    return {"cycles":{
      "A_foundations":{"engines":["task_transition","skill_gate","select_model","core_health"],
        "blueprint":"GOD AI states/orchestration, skill lifecycle, model ecosystem, 72 cores"},
      "B_creative":{"engines":["creative_manifest","character_package","episode_runtime","storyboard","game_design_check","social_package"],
        "blueprint":"GENESIS, Character/Avatar/Companion, World, Story, Movie/TV, Cartoon, Music/Voice, CGI, Game, Social"},
      "C_business_owner":{"engines":["order_transition","owner_metrics","incident_step","learning_plan","notification_route"],
        "blueprint":"Business marketplace, Owner Command Center, NEXUS, Security, Notifications, Analytics, Learning, Trading paper, CloudMine catalog-only"}},
     "nova_ideas":NOVA_IDEAS,"approvals_queued":CYCLE_APPROVALS,
     "canonical":bp.CANONICAL}
