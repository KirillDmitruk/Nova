from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    project_id: str | None = Field(default=None, max_length=100)
    message: str = Field(
        min_length=1,
        max_length=10000,
    )


class ChatResponse(BaseModel):
    answer: str