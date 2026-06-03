import { NextResponse } from "next/server";
import { generateMasterclassCardNews } from "@/lib/masterclass-cardnews";
import type { MasterclassCardNewsInput } from "@/lib/masterclass-cardnews";

function cleanSession(value: unknown): MasterclassCardNewsInput | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Partial<Record<keyof MasterclassCardNewsInput, unknown>>;
  const required: (keyof MasterclassCardNewsInput)[] = [
    "id",
    "title",
    "speaker",
    "role",
    "date",
    "location",
    "posterUrl",
    "summary",
    "sourceUrl",
  ];

  if (required.some((key) => typeof record[key] !== "string")) {
    return null;
  }

  return required.reduce((next, key) => {
    next[key] = String(record[key]).trim();
    return next;
  }, {} as MasterclassCardNewsInput);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      session?: unknown;
      force?: boolean;
    };
    const session = cleanSession(body.session);

    if (!session) {
      return NextResponse.json(
        { error: "Masterclass session payload is invalid." },
        { status: 400 },
      );
    }

    const cardNews = await generateMasterclassCardNews(session, {
      force: body.force === true,
    });

    return NextResponse.json({ cardNews });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Masterclass cardnews generation failed.",
      },
      { status: 500 },
    );
  }
}
