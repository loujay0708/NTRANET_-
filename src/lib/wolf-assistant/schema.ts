export type AssistantIntent =
  | "overview"
  | "urgent_focus"
  | "by_subject"
  | "by_deadline"
  | "action_prep"
  | "flagged_items"
  | "summary_only"
  | "next_actions"
  | "missing_or_unknown"
  | "render_kanban"
  | "render_markdown_dashboard"
  | "strict_json"
  | "contact_lookup"
  | "navigation"
  | "small_talk"
  | "unknown";

export type OutputMode =
  | "strict_json"
  | "markdown_dashboard"
  | "kanban_markdown"
  | "compact_summary";

export type TaskType =
  | "write"
  | "quiz"
  | "reading_note"
  | "worksheet"
  | "discussion"
  | "question_prep"
  | "memo"
  | "research"
  | "unknown";

export type TaskPriority = "urgent" | "normal" | "later" | "unknown";

export type AssistantRequest = {
  question: string;
  normalized: string;
  intent: AssistantIntent;
  outputMode: OutputMode;
  filters: {
    maxDday: number | null;
    thisWeek: boolean;
    flags: string[];
    taskTypes: TaskType[];
    subjectQuery: string | null;
    missingOnly: boolean;
  };
  sort: "due_asc" | "default";
};

export type CanonicalTaskItem = {
  id: string;
  title: string | null;
  course: string | null;
  owner: string | null;
  due_date: string | null;
  due_text: string | null;
  dday: number | null;
  status: "open" | "submitted" | "unknown";
  task_type: TaskType;
  priority: TaskPriority;
  flags: string[];
  notes: string[];
  raw_text: string;
  confidence: number;
  parse_warnings: string[];
};

export type CanonicalTaskGroup = {
  group_key: string;
  group_label: string;
  items: CanonicalTaskItem[];
};

export type CanonicalTaskResponse = {
  meta: {
    generated_at: string;
    source_type: "raw_text" | "parsed_lms" | "manual_input";
    language: "ko";
    intent: AssistantIntent;
    output_mode: OutputMode;
    query: string;
  };
  summary: {
    total_open: number;
    urgent_count: number;
    normal_count: number;
    later_count: number;
    unknown_due_count: number;
    required_count: number;
  };
  groups: CanonicalTaskGroup[];
  unknown_items: CanonicalTaskItem[];
  suggested_actions: string[];
  parse_warnings: string[];
};

export type WolfAssistantStructuredResponse = {
  answer: string;
  provider?: string;
};
