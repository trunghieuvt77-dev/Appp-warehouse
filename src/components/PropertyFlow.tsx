import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Home, MapPin, Bed, Bath, Plus, Save, Facebook, Loader2, Trash2, Edit2, Copy, Check, ExternalLink } from 'lucide-react';
import { Property } from '../types';
import { generateFacebookPost } from '../services/geminiService';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (property: Partial<Property>) => Promise<void>;
  initialData?: Property | null;
}

const WARDS = [
  "Phường 1", "Phường 2", "Phường 3", "Phường 4", "Phường 5", "Phường 6", 
  "Phường 7", "Phường 8", "Phường 9", "Phường 10", "Phường 11", "Phường 12", 
  "Phường Thắng Nhất", "Phường Thắng Nhì", "Phường Thắng Tam", "Phường Rạch Dừa"
];

const STATUS_OPTIONS = [
  "Đất Trống", "Cấp 4", "1 Trệt 1 Lầu", "1 Trệt 2 Lầu", "1 Trệt 3 Lầu", 
  "1 Trệt 4 Lầu", "1 Trệt 5 Lầu", "1 Trệt 6 Lầu", "Biệt Thự", "Villa", "Căn Hộ", "Cao Ốc"
];

const CERTIFICATES = [
  "", "Bìa Đỏ đất ở", "Bìa Hồng Hoàn Công", "Hợp Đồng Uỷ Quyền"
];

const OWNERSHIP_TYPES = [
  "", "Chính Chủ", "Chính Chủ Gửi Bán", "CCDV"
];

export function PropertyModal({ isOpen, onClose, onSave, initialData }: ModalProps) {
  const [formData, setFormData] = useState<Partial<Property>>({
    sku: '',
    address: '',
    ward: WARDS[0],
    status: STATUS_OPTIONS[0],
    description: '',
    price: '',
    certificate: '',
    bedrooms: 0,
    toilets: 0,
    images: [],
    ownershipType: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        sku: initialData.sku || '',
        address: initialData.address || '',
        ward: initialData.ward || WARDS[0],
        status: initialData.status || STATUS_OPTIONS[0],
        description: initialData.description || '',
        price: initialData.price || '',
        certificate: initialData.certificate || '',
        bedrooms: initialData.bedrooms || 0,
        toilets: initialData.toilets || 0,
        images: initialData.images || [],
        ownershipType: initialData.ownershipType || '',
      });
    } else {
      setFormData({
        sku: '',
        address: '',
        ward: WARDS[0],
        status: STATUS_OPTIONS[0],
        description: '',
        price: '',
        certificate: '',
        bedrooms: 0,
        toilets: 0,
        images: [],
        ownershipType: '',
      });
    }
  }, [initialData, isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const currentImages = formData.images || [];
    const remaining = 8 - currentImages.length;
    const toAdd = Math.min(files.length, remaining);

    if (toAdd <= 0) {
      alert("Đã đạt tối đa 8 hình ảnh");
      return;
    }

    for (let i = 0; i < toAdd; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 800;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Compress to 0.7 quality to keep size small (~100KB)
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          setFormData(prev => ({
            ...prev,
            images: [...(prev.images || []), compressedDataUrl]
          }));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
    // Reset input
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(formData);
      if (confirm('Lưu thành công! Bạn Có Muốn Tôi Sửa Bài Và Đăng lên Facebook không?')) {
        // Trigger parent state transition to FB Modal if needed
        // For now, we rely on the parent App to handle the flow via effects/state
        window.dispatchEvent(new CustomEvent('property-saved-trigger-fb', { detail: { property: formData } }));
      }
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="relative w-full max-w-lg overflow-hidden rounded-t-[32px] sm:rounded-[32px] bg-white shadow-2xl border-t sm:border border-slate-100"
          >
            <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mt-3 sm:hidden" />
            
            <div className="flex items-center justify-between border-b border-slate-50 p-6">
              <h2 className="text-lg font-bold text-slate-800 uppercase tracking-tight">
                {initialData ? 'Cập nhật kho' : 'Thêm Sản Phẩm'}
              </h2>
              <button
                onClick={onClose}
                className="rounded-full p-2 transition-colors hover:bg-slate-50 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Mã Số (SKU)</label>
                  <input
                    placeholder="Mã số..."
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Phường</label>
                  <select
                    value={formData.ward}
                    onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                  >
                    {WARDS.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Địa chỉ</label>
                <input
                  placeholder="Số nhà, tên đường..."
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white transition-all"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Hiện trạng</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                >
                  {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Loại Hình</label>
                <select
                  value={formData.ownershipType}
                  onChange={(e) => setFormData({ ...formData, ownershipType: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                >
                  {OWNERSHIP_TYPES.map(o => <option key={o} value={o}>{o || '-- Loại nguồn --'}</option>)}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Mô tả chi tiết</label>
                <textarea
                  placeholder="Mô tả chi tiết thêm về sản phẩm..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white transition-all resize-none h-24"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Phòng Ngủ</label>
                  <input
                    type="number"
                    value={formData.bedrooms}
                    onChange={(e) => setFormData({ ...formData, bedrooms: parseInt(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Toilet</label>
                  <input
                    type="number"
                    value={formData.toilets}
                    onChange={(e) => setFormData({ ...formData, toilets: parseInt(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Giá Bán</label>
                  <input
                    placeholder="Ví dụ: 5.5 tỷ..."
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-bold text-indigo-600 outline-none focus:border-indigo-400 focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Giấy chứng nhận</label>
                  <select
                    value={formData.certificate}
                    onChange={(e) => setFormData({ ...formData, certificate: e.target.value as any })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white"
                  >
                    {CERTIFICATES.map(c => <option key={c} value={c}>{c || '-- Chọn pháp lý --'}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 flex justify-between">
                  <span>Hình ảnh (Tối đa 8 ảnh)</span>
                  <span>{formData.images?.length || 0}/8</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {formData.images?.map((url, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-slate-100 group">
                      <img src={url} className="h-full w-full object-cover" />
                      <button 
                        type="button"
                        onClick={() => {
                          const newImages = [...(formData.images || [])];
                          newImages.splice(i, 1);
                          setFormData({ ...formData, images: newImages });
                        }}
                        className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                      >
                        <X className="h-4 w-4 text-white" />
                      </button>
                    </div>
                  ))}
                  {(formData.images?.length || 0) < 8 && (
                    <div className="relative aspect-square">
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      />
                      <button
                        type="button"
                        className="w-full h-full rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-300 hover:border-indigo-300 hover:text-indigo-400 transition-all bg-slate-50/50"
                      >
                        <Plus className="h-6 w-6 mb-1" />
                        <span className="text-[8px] font-bold">UP ẢNH</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 p-4 font-bold text-white shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 uppercase tracking-widest text-sm"
                >
                  {isSaving ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Lưu thay đổi
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface PostProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  onPosted: (propertyId: string) => Promise<void>;
}

export function FacebookDraftModal({ isOpen, onClose, property, onPosted }: PostProps) {
  const [content, setContent] = useState('');
  const [contactName, setContactName] = useState('Hiếu');
  const [contactPhone, setContactPhone] = useState('0846688788');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (property.aiContent) {
        setContent(property.aiContent);
      }
    }
  }, [isOpen, property]);

  const handleGenerate = async () => {
    if (!contactName || !contactPhone) {
      alert("Vui lòng điền Tên và Số điện thoại để AI cập nhật bài viết.");
      return;
    }
    setIsGenerating(true);
    const text = await generateFacebookPost(property, contactName, contactPhone);
    setContent(text);
    setIsGenerating(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy!', err);
    }
  };

  const handleShare = async () => {
    // Ensure content is copied before navigating
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
    } catch (err) {
      console.error('Failed to copy!', err);
    }

    // Open Facebook
    const fbUrl = `https://www.facebook.com/`;
    window.open(fbUrl, '_blank');
    
    if (property.id) {
        onPosted(property.id);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="relative w-full max-w-lg rounded-t-[40px] sm:rounded-[32px] bg-white shadow-2xl p-6 border-t sm:border border-slate-100"
          >
            <div className="w-12 h-1 bg-slate-100 rounded-full mx-auto mb-6 sm:hidden" />
            
            <div className="flex items-center justify-between mb-6 px-1">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <Facebook className="h-5 w-5" />
                </div>
                <div>
                   <h2 className="text-base font-bold text-slate-800 leading-none">AI Soạn Thảo</h2>
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Facebook Marketing</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-full p-2 hover:bg-slate-50 text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
               <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-3xl border border-slate-100">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Tên LH</label>
                    <input 
                      placeholder="Tên đổi mới..." 
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-700 outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Số Điện Thoại</label>
                    <input 
                      placeholder="09xxx..." 
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-700 outline-none focus:border-indigo-400"
                    />
                  </div>
               </div>

               <div className="relative group">
                 <textarea
                   value={content}
                   onChange={(e) => setContent(e.target.value)}
                   className="w-full h-72 p-5 rounded-[24px] border border-slate-100 bg-slate-50 text-slate-700 text-sm font-medium outline-none focus:border-indigo-400 focus:bg-white transition-all scrollbar-hide resize-none leading-relaxed"
                 />
                 <button 
                   onClick={handleCopy}
                   className="absolute bottom-4 right-4 h-10 w-10 bg-white shadow-lg border border-slate-100 rounded-xl flex items-center justify-center text-slate-600 hover:text-indigo-600 transition-all active:scale-90"
                   title="Copy nội dung"
                 >
                   {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                 </button>
               </div>

               <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 bg-amber-400 rounded-full flex-shrink-0" />
                    <p className="text-[10px] font-bold text-amber-800 uppercase">Hướng dẫn đăng bài (Thực hiện thủ công):</p>
                  </div>
                  <ol className="text-[9px] font-bold text-amber-700 space-y-1 list-decimal pl-4 uppercase leading-tight">
                    <li>Hệ thống đã tự động COPY bài viết cho bạn.</li>
                    <li>Nhấn "MỞ FACEBOOK" dưới đây.</li>
                    <li>Dán (Paste/Ctrl+V) vào ô "Hiếu ơi, bạn đang nghĩ gì?".</li>
                    <li>Tải lên 8 ảnh đã chuẩn bị từ máy của bạn.</li>
                  </ol>
               </div>

               <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="bg-slate-100 text-slate-600 font-bold py-4 rounded-2xl text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-200 transition-all disabled:opacity-50"
                  >
                    {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Tạo lại với AI'}
                  </button>
                  <button
                    onClick={handleShare}
                    className="bg-indigo-600 text-white font-bold py-4 rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all active:scale-95"
                  >
                    {copied ? 'Đã Copy & Mở FB' : 'Mở Facebook'}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
               </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
