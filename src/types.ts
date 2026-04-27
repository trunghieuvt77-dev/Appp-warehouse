export interface Property {
  id?: string;
  sku: string;
  address: string;
  ward: string;
  status: string;
  description: string;
  price: string;
  certificate: 'Bìa Đỏ đất ở' | 'Bìa Hồng Hoàn Công' | 'Hợp Đồng Uỷ Quyền' | '';
  bedrooms: number;
  toilets: number;
  images: string[];
  ownerId: string;
  createdAt: any;
  updatedAt: any;
  aiContent?: string;
  postStatus: 'draft' | 'pending' | 'posted';
  ownershipType: 'Chính Chủ' | 'Chính Chủ Gửi Bán' | 'CCDV' | '';
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}
