# app/models/dim_date.py
from sqlmodel import SQLModel, Field, Relationship
from typing import List
from datetime import date


class DimDate(SQLModel, table=True):
    __tablename__ = "DimDate"

    DateKey: int = Field(primary_key=True)                    # e.g. 20251120
    FullDate: date = Field(unique=True, index=True, nullable=False)

    DayNumberOfWeek: int = Field()
    DayNameOfWeek: str = Field(max_length=20)
    DayOfMonth: int = Field()
    DayOfYear: int = Field()
    WeekOfYear: int = Field()
    MonthNumber: int = Field()
    MonthName: str = Field(max_length=20)
    QuarterNumber: int = Field()
    QuarterName: str = Field(max_length=10)
    YearNumber: int = Field()

    # Reverse relationship - now properly linked
    projects_start: List["Project"] = Relationship(
        back_populates="start_date_dim",
        sa_relationship_kwargs={"foreign_keys": "Project.startDate"}
    )