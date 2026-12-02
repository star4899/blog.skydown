export interface ImageAsset {
  imgName: string;
  registered: boolean;
}

export interface FileAsset {
  fileName: string;
  fileOriginName: string;
  size: number;
  registered: boolean;
}

export interface ReplyItem {
  id?: string;
  idx: number;
  name: string;
  content: string;
  originUser?: string;
  view: boolean;
  date: string;
  updateDate?: string;
}

export interface Reply extends ReplyItem {
  slave: ReplyItem[];
}

export interface Post {
  _id: string;
  idx: number;
  title: string;
  content: string;
  author: string;
  category: string;
  subCategory: string;
  categoryName?: string;
  subCategoryName?: string;
  replyCount?: number;
  images: ImageAsset[];
  files: FileAsset[];
  fixed: boolean;
  complete: boolean;
  auth: boolean;
  view: boolean;
  date: string;
  updateDate?: string;
  reply: Reply[];
}

export interface PostCollectionResponse {
  status: number;
  type: string | false;
  loginState: boolean;
  isScroll: boolean;
  redirect: boolean;
  page: number;
  total: number;
  post: Post[];
  category?: string;
  subCategory?: string;
  msg?: string;
}

export interface SessionResponse {
  loginState: boolean;
}

export interface MutationResponse extends Partial<PostCollectionResponse> {
  status: number;
  msg?: string;
  reply?: Partial<Reply> & {
    parentIdx?: number;
    slaveIdx?: number;
  };
}

export interface UploadResponse {
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
}
