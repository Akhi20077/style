export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  personalTags: string[];
}

export interface ProfileStats {
  savedCount: number;
  collectionsCount: number;
}
