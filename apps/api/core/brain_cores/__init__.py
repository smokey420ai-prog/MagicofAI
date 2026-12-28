# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Motherboard registry: every core module (ids 5-96) plugs in here.

v45 (Dec 28, 2026): cores 73-96 added, all real_bounded
(deterministic checklist/report; live surfaces execute in the web
client / existing services). Cores plug into four motherboards
(core/motherboard.py MOTHERBOARDS, 24 cores each) under one Brain
Core; owner-only, Sovereign unchanged.

Each entry is one self-contained module with its own ``META``,
``run()`` and ``build_code()``. No core imports another core's module;
cores talk through the Brain Core router and the shared job/state
systems only. ``_common`` holds shared utilities, not core logic.
"""
from __future__ import annotations

from core.brain_cores import research
from core.brain_cores import integration
from core.brain_cores import upgrade
from core.brain_cores import self_improvement
from core.brain_cores import self_evolving_healing
from core.brain_cores import universal_generation
from core.brain_cores import financial
from core.brain_cores import business
from core.brain_cores import promoting
from core.brain_cores import tax
from core.brain_cores import paperwork_documents
from core.brain_cores import crypto
from core.brain_cores import speed
from core.brain_cores import long_context
from core.brain_cores import local_models
from core.brain_cores import openrouter
from core.brain_cores import voice
from core.brain_cores import vision
from core.brain_cores import image_media
from core.brain_cores import search_knowledge
from core.brain_cores import automation_offline
from core.brain_cores import payment
from core.brain_cores import withdrawal
from core.brain_cores import key_detector
from core.brain_cores import code_gap_detector
from core.brain_cores import dependency_detector
from core.brain_cores import performance_detector
from core.brain_cores import security_health_detector
from core.brain_cores import speech_to_speech
from core.brain_cores import avatar_maker
from core.brain_cores import character_maker
from core.brain_cores import model_3d_maker
from core.brain_cores import cartoon_maker
from core.brain_cores import voice_maker
from core.brain_cores import app_website_maker
from core.brain_cores import tv_movie_maker
from core.brain_cores import episode_maker
from core.brain_cores import audiobook_maker
from core.brain_cores import comic_audiobook_maker
from core.brain_cores import moving_picture_book_maker
from core.brain_cores import novel_builder
from core.brain_cores import api_maker
from core.brain_cores import ui_maker
from core.brain_cores import companion_maker
from core.brain_cores import combiner
from core.brain_cores import world_building
from core.brain_cores import security_copyright
from core.brain_cores import social_media
from core.brain_cores import publishing
from core.brain_cores import app_connector
from core.brain_cores import universal_creation
from core.brain_cores import gpu_cloud_catalog
from core.brain_cores import quality_assurance
from core.brain_cores import data_analytics
from core.brain_cores import seo_discovery
from core.brain_cores import accessibility
from core.brain_cores import localization
from core.brain_cores import game_maker
from core.brain_cores import music_maker
from core.brain_cores import knowledge_graph
from core.brain_cores import agent_orchestration

from core.brain_cores import tool_graph
from core.brain_cores import search_synthesis
from core.brain_cores import workflow_composition
from core.brain_cores import provider_health_quota
from core.brain_cores import learning_eval
from core.brain_cores import quality_safety_filter
from core.brain_cores import recommendation

# v45 immersion/Royale cores 73-96 (bounded; see each module).
from core.brain_cores import vr_presence
from core.brain_cores import locomotion_comfort
from core.brain_cores import avatar_embodiment
from core.brain_cores import companion_orchestration
from core.brain_cores import planet_walkthrough
from core.brain_cores import royale_arena
from core.brain_cores import spatial_audio
from core.brain_cores import haptics_feedback
from core.brain_cores import first_person_camera
from core.brain_cores import block_safety
from core.brain_cores import onboarding_guide
from core.brain_cores import owner_menu
from core.brain_cores import phone_controls
from core.brain_cores import living_face_expression
from core.brain_cores import wardrobe_outfit
from core.brain_cores import citizen_life
from core.brain_cores import quest_moons_arc
from core.brain_cores import wrist_starphone
from core.brain_cores import sector_map_navigation
from core.brain_cores import ship_garage_travel
from core.brain_cores import hud_vitals
from core.brain_cores import world_weather_daynight
from core.brain_cores import cloud_cpu_orchestration
from core.brain_cores import database_systems_orchestration

MODULES = {
    "research": research,
    "integration": integration,
    "upgrade": upgrade,
    "self_improvement": self_improvement,
    "self_evolving_healing": self_evolving_healing,
    "universal_generation": universal_generation,
    "financial": financial,
    "business": business,
    "promoting": promoting,
    "tax": tax,
    "paperwork_documents": paperwork_documents,
    "crypto": crypto,
    "speed": speed,
    "long_context": long_context,
    "local_models": local_models,
    "openrouter": openrouter,
    "voice": voice,
    "vision": vision,
    "image_media": image_media,
    "search_knowledge": search_knowledge,
    "automation_offline": automation_offline,
    "payment": payment,
    "withdrawal": withdrawal,
    "key_detector": key_detector,
    "code_gap_detector": code_gap_detector,
    "dependency_detector": dependency_detector,
    "performance_detector": performance_detector,
    "security_health_detector": security_health_detector,
    "speech_to_speech": speech_to_speech,
    "avatar_maker": avatar_maker,
    "character_maker": character_maker,
    "model_3d_maker": model_3d_maker,
    "cartoon_maker": cartoon_maker,
    "voice_maker": voice_maker,
    "app_website_maker": app_website_maker,
    "tv_movie_maker": tv_movie_maker,
    "episode_maker": episode_maker,
    "audiobook_maker": audiobook_maker,
    "comic_audiobook_maker": comic_audiobook_maker,
    "moving_picture_book_maker": moving_picture_book_maker,
    "novel_builder": novel_builder,
    "api_maker": api_maker,
    "ui_maker": ui_maker,
    "companion_maker": companion_maker,
    "combiner": combiner,
    "world_building": world_building,
    "security_copyright": security_copyright,
    "social_media": social_media,
    "publishing": publishing,
    "app_connector": app_connector,
    "universal_creation": universal_creation,
    "gpu_cloud_catalog": gpu_cloud_catalog,
    "quality_assurance": quality_assurance,
    "data_analytics": data_analytics,
    "seo_discovery": seo_discovery,
    "accessibility": accessibility,
    "localization": localization,
    "game_maker": game_maker,
    "music_maker": music_maker,
    "knowledge_graph": knowledge_graph,
    "agent_orchestration": agent_orchestration,
    "tool_graph": tool_graph,
    "search_synthesis": search_synthesis,
    "workflow_composition": workflow_composition,
    "provider_health_quota": provider_health_quota,
    "learning_eval": learning_eval,
    "quality_safety_filter": quality_safety_filter,
    "recommendation": recommendation,
    "vr_presence": vr_presence,
    "locomotion_comfort": locomotion_comfort,
    "avatar_embodiment": avatar_embodiment,
    "companion_orchestration": companion_orchestration,
    "planet_walkthrough": planet_walkthrough,
    "royale_arena": royale_arena,
    "spatial_audio": spatial_audio,
    "haptics_feedback": haptics_feedback,
    "first_person_camera": first_person_camera,
    "block_safety": block_safety,
    "onboarding_guide": onboarding_guide,
    "owner_menu": owner_menu,
    "phone_controls": phone_controls,
    "living_face_expression": living_face_expression,
    "wardrobe_outfit": wardrobe_outfit,
    "citizen_life": citizen_life,
    "quest_moons_arc": quest_moons_arc,
    "wrist_starphone": wrist_starphone,
    "sector_map_navigation": sector_map_navigation,
    "ship_garage_travel": ship_garage_travel,
    "hud_vitals": hud_vitals,
    "world_weather_daynight": world_weather_daynight,
    "cloud_cpu_orchestration": cloud_cpu_orchestration,
    "database_systems_orchestration": database_systems_orchestration,
}

META = {cid: {**mod.META, "version": mod.META.get("version", "2.0"),
              "upgraded": mod.META.get("upgraded", "2026-12-23"),
              "owner_only": True}
        for cid, mod in MODULES.items()}

CORE_IDS = tuple(MODULES)


def get_runner(core_id: str):
    return MODULES[core_id].run


def get_build_code(core_id: str):
    return MODULES[core_id].build_code
