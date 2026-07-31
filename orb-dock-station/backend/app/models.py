"""Pydantic models for ORB Dock Station"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from datetime import datetime
from enum import Enum

# ─── Enums ─────────────────────────────────────────────

class ProfileState(str, Enum):
    DRAFT = "draft"
    PUBLISHED = "published"

class OrbChannel(str, Enum):
    WEB = "web"
    TELEPHONE = "telephone"
    SIP = "sip"

class HealthStatus(str, Enum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"

class PointerStatus(str, Enum):
    NEW = "new"
    VERIFIED = "verified"
    RECOVERED = "recovered"
    OWNER_VERIFIED = "owner_verified"
    DEPRECATED = "deprecated"
    REMOVED = "removed"

class SpeedDoctrine(str, Enum):
    GLIDE = "glide"
    BRISK = "brisk"
    URGENT = "urgent"

# ─── Profile Sub-models ────────────────────────────────

class PersonalityBlend(BaseModel):
    conviction: float = Field(0.75, ge=0.0, le=1.0)
    warmth: float = Field(0.60, ge=0.0, le=1.0)
    humor: float = Field(0.30, ge=0.0, le=1.0)
    directness: float = Field(0.80, ge=0.0, le=1.0)
    humor_requires_evidence: bool = True
    first_person_mandatory: bool = True
    anti_decoration_rule: bool = True

class StageDirective(BaseModel):
    stage: str
    emphasis: str
    tone_note: str = ""

class SpeechSettings(BaseModel):
    allow_interruption: bool = True
    interruption_sensitivity: float = Field(0.5, ge=0.0, le=1.0)
    pause_timeout_ms: int = Field(800, ge=100, le=5000)
    prefix_padding_ms: int = Field(300, ge=0, le=1000)
    microphone_sensitivity: float = Field(0.7, ge=0.0, le=1.0)
    reengage_after_silence: bool = True
    reengage_delay_ms: int = Field(15000, ge=1000, le=60000)
    greeting_text: str = "Hello. I'm Weaver. How can I help you today?"
    tone_check_enabled: bool = True

class ModelLane(BaseModel):
    name: str
    provider: str
    endpoint: str
    healthy: bool = True
    priority: int = 1
    local: bool = True
    cost_per_1k: float = 0.0

class IntelligenceConfig(BaseModel):
    lanes: List[ModelLane] = []
    active_lane: str = "universal"
    fallback_enabled: bool = True

class ToolEntry(BaseModel):
    id: str
    name: str
    description: str
    enabled: bool = False
    requires_approval: bool = True
    category: str = "general"

class AppearanceConfig(BaseModel):
    skin: str = "factory-orb-v1"
    speed_doctrine: SpeedDoctrine = SpeedDoctrine.GLIDE
    clumsy_motion_enabled: bool = False
    clumsy_intensity: float = Field(0.3, ge=0.0, le=1.0)
    stance_variation_px: int = 3

class DeploymentTarget(BaseModel):
    channel: OrbChannel
    published_profile_id: Optional[str] = None
    active: bool = True

# ─── Main Profile Model ────────────────────────────────

class OrbProfile(BaseModel):
    id: str
    name: str
    display_name: str
    channel: OrbChannel = OrbChannel.WEB
    state: ProfileState = ProfileState.DRAFT
    version: int = 1
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    published_at: Optional[datetime] = None

    personality: PersonalityBlend = Field(default_factory=PersonalityBlend)
    stage_directives: List[StageDirective] = []
    prohibited_patterns: List[str] = []

    speech: SpeechSettings = Field(default_factory=SpeechSettings)
    intelligence: IntelligenceConfig = Field(default_factory=IntelligenceConfig)
    tools: List[ToolEntry] = []
    appearance: AppearanceConfig = Field(default_factory=AppearanceConfig)
    deployment: List[DeploymentTarget] = []

class ProfileVersion(BaseModel):
    profile_id: str
    version: int
    state: ProfileState
    snapshot: Dict[str, Any]
    created_at: datetime
    published_by: Optional[str] = None
    change_summary: str = ""

# ─── Request/Response Models ───────────────────────────

class ProfileCreate(BaseModel):
    name: str
    display_name: str
    channel: OrbChannel = OrbChannel.WEB

class ProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    personality: Optional[PersonalityBlend] = None
    speech: Optional[SpeechSettings] = None
    intelligence: Optional[IntelligenceConfig] = None
    tools: Optional[List[ToolEntry]] = None
    appearance: Optional[AppearanceConfig] = None
    stage_directives: Optional[List[StageDirective]] = None
    prohibited_patterns: Optional[List[str]] = None

class PublishRequest(BaseModel):
    change_summary: str = ""

class HealthReport(BaseModel):
    pointer_confidence: float = Field(0.0, ge=0.0, le=1.0)
    model_reachability: HealthStatus
    voice_reachability: HealthStatus
    overall: HealthStatus
    checks: Dict[str, Any] = {}

class ConversationSession(BaseModel):
    session_id: str
    profile_id: str
    started_at: datetime
    ended_at: Optional[datetime] = None
    transcript: List[Dict[str, Any]] = []
    outcome: Optional[str] = None
    stage_transitions: List[str] = []
    actions_requested: int = 0
    actions_approved: int = 0
    actions_verified: int = 0

class StatisticsSnapshot(BaseModel):
    profile_id: str
    period_start: datetime
    period_end: datetime
    conversations_total: int = 0
    avg_time_to_first_word_ms: Optional[float] = None
    avg_speech_recognition_ms: Optional[float] = None
    avg_llm_response_ms: Optional[float] = None
    avg_tts_generation_ms: Optional[float] = None
    cache_hit_percent: float = 0.0
    interrupted_responses: int = 0
    failed_mic_permissions: int = 0
    pointer_success_rate: float = 0.0
    guided_journeys_completed: int = 0
    actions_requested: int = 0
    actions_approved: int = 0
    actions_verified: int = 0
    visitor_abandonment_stage: Optional[str] = None
    local_vs_api_cost_ratio: float = 1.0

class DiagnosticEntry(BaseModel):
    id: str
    category: str
    severity: Literal["info", "warning", "critical"]
    message: str
    remediation: Optional[str] = None
    detected_at: datetime
    resolved_at: Optional[datetime] = None
    auto_resolvable: bool = False

class TryItLiveResult(BaseModel):
    test_type: str
    passed: bool
    notes: str = ""
    audio_url: Optional[str] = None
    latency_ms: Optional[int] = None
    tone_flags: List[str] = []

class OwnerLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    owner: Dict[str, Any]
