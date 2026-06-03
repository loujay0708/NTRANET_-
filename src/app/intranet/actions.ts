"use server";

import { revalidatePath } from "next/cache";
import { hasScope } from "@/lib/access-policy";
import {
  createIntranetEvent,
  createIntranetPost,
  createIntranetResource,
} from "@/lib/intranet-store";
import type {
  IntranetEventCategory,
  IntranetPostType,
} from "@/lib/intranet-content-types";
import { getSession } from "@/lib/session";

const postTypes = new Set<IntranetPostType>(["과제", "공지", "수업", "자료"]);
const eventCategories = new Set<IntranetEventCategory>([
  "내부행사",
  "외부행사",
  "Masterclass",
  "마감",
  "수업",
]);

function assertTeacher(
  user: Awaited<ReturnType<typeof getSession>>,
): asserts user is NonNullable<Awaited<ReturnType<typeof getSession>>> {
  if (
    !user ||
    (!hasScope(user, "operations:read") &&
      !/teacher|faculty|교사|선생|ops/i.test(user.role))
  ) {
    throw new Error("교사용 작성 권한이 없습니다.");
  }
}

function field(formData: FormData, name: string, fallback = "") {
  return String(formData.get(name) ?? fallback).trim();
}

export async function createTeacherPostAction(formData: FormData) {
  const user = await getSession();
  assertTeacher(user);

  const title = field(formData, "title");
  const subject = field(formData, "subject", "학사관리");
  const typeValue = field(formData, "type", "공지");
  const type = postTypes.has(typeValue as IntranetPostType)
    ? (typeValue as IntranetPostType)
    : "공지";

  if (!title) {
    throw new Error("게시물 제목을 입력해야 합니다.");
  }

  const record = await createIntranetPost(
    {
      type,
      title,
      subject,
      date: field(formData, "date", new Date().toISOString().slice(0, 10)),
      due: field(formData, "due") || undefined,
      summary: field(formData, "summary", "교사 등록 게시물입니다."),
    },
    user,
  );
  revalidatePath("/");
  return record;
}

export async function createTeacherEventAction(formData: FormData) {
  const user = await getSession();
  assertTeacher(user);

  const title = field(formData, "title");
  const categoryValue = field(formData, "category", "내부행사");
  const category = eventCategories.has(categoryValue as IntranetEventCategory)
    ? (categoryValue as IntranetEventCategory)
    : "내부행사";

  if (!title) {
    throw new Error("일정 제목을 입력해야 합니다.");
  }

  const record = await createIntranetEvent(
    {
      title,
      date: field(formData, "date", new Date().toISOString().slice(0, 10)),
      time: field(formData, "time", "16:00"),
      category,
    },
    user,
  );
  revalidatePath("/");
  return record;
}

export async function createTeacherResourceAction(formData: FormData) {
  const user = await getSession();
  assertTeacher(user);

  const subject = field(formData, "resourceSubject", "학사관리");
  const title = field(formData, "resourceTitle");

  if (!title) {
    throw new Error("자료 제목을 입력해야 합니다.");
  }

  const result = await createIntranetResource(
    {
      subject,
      title,
      fileName: field(formData, "resourceFileName", "첨부 파일 없음"),
      note: field(formData, "resourceNote", "자료 설명이 입력되지 않았습니다."),
    },
    user,
  );
  revalidatePath("/");
  return result;
}
