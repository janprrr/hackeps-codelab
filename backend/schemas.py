from typing import Literal

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


class UserSummary(BaseModel):
    id: int
    username: str
    full_name: str
    role: Literal["student", "teacher"]


class LoginResponse(BaseModel):
    token: str
    role: Literal["student", "teacher"]
    user: UserSummary


class ExerciseListItem(BaseModel):
    id: int
    title: str
    concept: str
    status: Literal["pending", "in_progress", "completed"]
    attempts_count: int


class ExerciseDetail(BaseModel):
    id: int
    title: str
    description: str
    concept: str
    buggy_code: str