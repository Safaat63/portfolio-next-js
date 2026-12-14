import type { Message } from "./types";

export const folders = ["Inbox","Archived","Spam","Trash"] as const;
export const stages = ["New lead","In discussion","Converted","Completed","Rejected"] as const;
export const views = ["Inbox","Unread","Starred","Replied","Sent","Drafts","Archived","Spam","Trash"] as const;
export type View = typeof views[number];
export type Thread = Message & {
  folder: typeof folders[number];
  starred: boolean;
  stage: typeof stages[number];
  replied: boolean;
};
export type Reply = { id:string; body:string; status:string; createdAt:string; tracked:boolean };
export type Inbox = {
  items:Thread[];
  ready:boolean;
  total:number;
  unread:number;
  latest:string;
};
export const pageSize = 15;
