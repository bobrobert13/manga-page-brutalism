export interface AccountProfile {
  id: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  primaryEmail: string | null;
  imageUrl: string;
  createdAt: number;
}
