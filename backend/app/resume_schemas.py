from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    original_filename: str
    file_size: int
    processing_status: str
    processing_error: str | None
    uploaded_at: datetime
    updated_at: datetime


class ResumeAnalysisResponse(BaseModel):
    resume: ResumeResponse
    analysis: dict[str, Any] | None


class SkillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    student_id: int
    skill_name: str
    skill_category: str
    source: str
    confidence: int | None
    created_at: datetime


class SkillInput(BaseModel):
    skill_name: str = Field(min_length=1, max_length=120)
    skill_category: str = Field(default="Skill", max_length=80)
    source: str = Field(default="student", pattern="^(resume|student)$")


class SkillUpdateRequest(BaseModel):
    skills: list[SkillInput] = Field(default_factory=list, max_length=100)
