export type IntranetPostType = "과제" | "공지" | "수업" | "자료";

export type IntranetEventCategory =
  | "내부행사"
  | "외부행사"
  | "Masterclass"
  | "마감"
  | "수업";

export type IntranetPostRecord = {
  id: string;
  type: IntranetPostType;
  subject: string;
  teacher: string;
  title: string;
  date: string;
  due?: string;
  summary: string;
  attachment?: string;
  attachmentUrl?: string;
  attachmentMimeType?: string;
  required?: boolean;
  submitted?: boolean;
  createdByUserId?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type IntranetEventRecord = {
  id: string;
  title: string;
  date: string;
  time: string;
  category: IntranetEventCategory;
  owner: string;
  createdByUserId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type IntranetResourceRecord = {
  id: string;
  subject: string;
  title: string;
  fileName: string;
  fileUrl?: string;
  mimeType?: string;
  size?: number;
  note: string;
  createdAt: string;
  teacher: string;
  createdByUserId?: string;
  updatedAt?: string;
};

export type IntranetContentData = {
  posts: IntranetPostRecord[];
  events: IntranetEventRecord[];
  resources: IntranetResourceRecord[];
};
