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
  followersCount: number;
  followingCount: number;
}

export interface ProfileSearchResult extends PublicProfile {
  isFollowing: boolean;
}

export interface ConnectionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isFollowing: boolean;
}
