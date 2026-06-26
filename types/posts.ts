import { Product } from './feed';

export interface PostAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FitPostSummary {
  id: string;
  userId: string;
  imageUrl: string;
  caption: string | null;
  tagCount: number;
  createdAt: string;
}

export interface PostTag {
  id: string;
  postId: string;
  productId: string | null;
  product: Product | null;
  customLabel: string | null;
  customImageUrl: string | null;
  customSourceUrl: string | null;
  positionX: number | null;
  positionY: number | null;
}

export interface FitPostDetail extends FitPostSummary {
  author: PostAuthor;
  tags: PostTag[];
  likeCount: number;
  likedByViewer: boolean;
}

export interface FitPostFeedItem extends FitPostSummary {
  author: PostAuthor;
  tags: PostTag[];
  likeCount: number;
  likedByViewer: boolean;
}

export interface DraftPostTag {
  id: string;
  product: Product | null;
  customLabel: string | null;
  customImageUrl: string | null;
  customSourceUrl: string | null;
  positionX: number | null;
  positionY: number | null;
}

export interface CreatePostTagInput {
  productId?: string | null;
  customLabel?: string | null;
  customImageUrl?: string | null;
  customSourceUrl?: string | null;
  positionX?: number | null;
  positionY?: number | null;
}
