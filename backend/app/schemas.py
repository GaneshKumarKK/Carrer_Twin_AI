from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def clean_list(values: list[str]) -> list[str]:
    return [value.strip() for value in values if value.strip()][:30]


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str
    college: str = Field(min_length=2, max_length=180)
    degree: str = Field(min_length=2, max_length=180)
    department: str = Field(min_length=2, max_length=180)
    current_year: int = Field(ge=1, le=8)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).lower()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).lower()


class ProfileUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    college: str = Field(min_length=2, max_length=180)
    degree: str = Field(min_length=2, max_length=180)
    department: str = Field(min_length=2, max_length=180)
    current_year: int = Field(ge=1, le=8)
    skills: list[str] = Field(default_factory=list, max_length=30)
    interests: list[str] = Field(default_factory=list, max_length=30)
    target_career: str = Field(default="", max_length=180)

    @field_validator("skills", "interests")
    @classmethod
    def normalize_lists(cls, value: list[str]) -> list[str]:
        return clean_list(value)


class StudentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    college: str
    degree: str
    department: str
    current_year: int
    skills: list[str]
    interests: list[str]
    target_career: str
    created_at: datetime
    updated_at: datetime


class AuthResponse(BaseModel):
    token: str
    user: StudentResponse
