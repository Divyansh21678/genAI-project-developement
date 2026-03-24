export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  tags: string[];
}

export interface Interaction {
  id?: string;
  userId: string;
  productId: string;
  type: 'click' | 'order';
  timestamp: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  createdAt: string;
}
