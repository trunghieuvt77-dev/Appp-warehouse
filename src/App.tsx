import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as htmlToImage from 'html-to-image';
import { 
  Plus, 
  Search, 
  Filter, 
  Facebook, 
  LogOut, 
  Home, 
  MapPin, 
  ChevronRight, 
  MoreVertical,
  Bed,
  Bath,
  Trash2,
  Edit2,
  Share2,
  Download,
  X,
  Link as LinkIcon,
  Check,
  Loader2
} from 'lucide-react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc, 
  serverTimestamp, 
  orderBy,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { Property, UserProfile } from './types';
import { PropertyModal, FacebookDraftModal } from './components/PropertyFlow';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { FileText, Coins } from 'lucide-react';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [isPropertyModalOpen, setIsPropertyModalOpen] = useState(false);
  const [isDraftModalOpen, setIsDraftModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [selectedForPost, setSelectedForPost] = useState<Property | null>(null);
  const [selectedForShare, setSelectedForShare] = useState<Property | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [publicProperty, setPublicProperty] = useState<Property | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(false);

  // Banner placeholder
  const bannerUrl = "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&q=80&w=1000";

  // Check for public property ID in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pId = params.get('p');
    if (pId) {
      const fetchPublic = async () => {
        setLoadingPublic(true);
        try {
          const docRef = doc(db, 'properties', pId);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            setPublicProperty({ id: snap.id, ...snap.data() } as Property);
          }
        } catch (error) {
          console.error("Error fetching public property:", error);
        } finally {
          setLoadingPublic(false);
        }
      };
      fetchPublic();
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Sync user profile
        const userRef = doc(db, 'users', u.uid);
        const userSnap = await getDoc(userRef);
        const isAdmin = u.email === 'thtelecom@gmail.com';
        
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            displayName: u.displayName || 'Người dùng',
            email: u.email || '',
            photoURL: u.photoURL || '',
            role: isAdmin ? 'admin' : 'user',
            uid: u.uid
          });
        } else if (isAdmin && userSnap.data().role !== 'admin') {
          // Ensure role is admin in DB
          await updateDoc(userRef, { role: 'admin' });
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'properties'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const props = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Property));
      setProperties(props);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'properties');
    });

    return () => unsubscribe();
  }, [user]);

  const filteredProperties = properties.filter(p => 
    p.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.ward?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handleTriggerFB = (e: any) => {
        // Find the property that was just saved by SKU or logic
        // For simplicity, if editingProperty is null, it's the newest added one
        // If not null, it's the one we were editing
        const savedProp = e.detail.property;
        // We find the real object from properties list to get the ID if it's new
        const fullProp = properties.find(p => p.sku === savedProp.sku) || savedProp;
        setSelectedForPost(fullProp);
        setIsDraftModalOpen(true);
    };

    window.addEventListener('property-saved-trigger-fb', handleTriggerFB);
    return () => window.removeEventListener('property-saved-trigger-fb', handleTriggerFB);
  }, [properties]);

  const handleLogin = () => signInWithPopup(auth, googleProvider);
  const handleLogout = () => signOut(auth);

  const saveProperty = async (data: Partial<Property>) => {
    if (!user) return;
    
    const payload = {
      sku: data.sku || '',
      address: data.address || '',
      ward: data.ward || '',
      status: data.status || '',
      description: data.description || '',
      price: data.price || '',
      certificate: data.certificate || '',
      bedrooms: data.bedrooms || 0,
      toilets: data.toilets || 0,
      images: data.images || [],
      ownershipType: data.ownershipType || '',
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
      postStatus: data.postStatus || 'draft',
      aiContent: data.aiContent || ''
    };

    try {
      if (editingProperty?.id) {
         await updateDoc(doc(db, 'properties', editingProperty.id), payload);
      } else {
         await addDoc(collection(db, 'properties'), {
           ...payload,
           createdAt: serverTimestamp(),
         });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, editingProperty?.id ? `properties/${editingProperty.id}` : 'properties');
    }
  };

  const deleteProperty = async (id: string) => {
    if (!id) return;

    try {
      await deleteDoc(doc(db, 'properties', id));
      setDeletingId(null);
    } catch (error: any) {
      console.error('Delete error:', error);
      let msg = 'Không thể xóa. ';
      if (error.message?.includes('permission-denied')) {
        msg += 'Bạn không có quyền xóa sản phẩm này.';
      } else {
        msg += 'Lỗi: ' + error.message;
      }
      alert(msg);
      setDeletingId(null);
      handleFirestoreError(error, OperationType.DELETE, `properties/${id}`);
    }
  };

  const openEdit = (p: Property) => {
    setEditingProperty(p);
    setIsPropertyModalOpen(true);
  };

  const openNew = () => {
    setEditingProperty(null);
    setIsPropertyModalOpen(true);
  };

  const markAsPosted = async (id: string) => {
      const prop = properties.find(p => p.id === id);
      if (prop) {
          setEditingProperty(prop);
          await saveProperty({ ...prop, postStatus: 'posted' });
          setEditingProperty(null);
      }
  };

  if (loading || loadingPublic) return (
    <div className="flex h-screen items-center justify-center bg-slate-50">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent text-indigo-600"></div>
    </div>
  );

  // Public Property View
  if (publicProperty) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4 md:p-10 font-sans">
        <div className="w-full max-w-[420px] bg-white rounded-[40px] shadow-2xl overflow-hidden border border-slate-100 relative">
          <button 
            onClick={() => {
              setPublicProperty(null);
              window.history.pushState({}, '', window.location.pathname);
            }}
            className="absolute top-4 left-4 z-40 h-10 w-10 bg-white/80 backdrop-blur-md rounded-full shadow-lg flex items-center justify-center text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
          
          <div className="detail-render">
              <SharePreviewContent property={publicProperty} visibilities={{ address: true, price: true, specs: true, description: true, footer: true }} />
          </div>
          
          <div className="p-6 bg-white border-t border-slate-50 flex flex-col gap-3">
             <button 
                onClick={() => window.open(`https://zalo.me/0846688788`, '_blank')}
                className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl text-sm uppercase tracking-widest shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
             >
                Liên hệ Zalo tư vấn
             </button>
             <button 
                onClick={() => {
                  setPublicProperty(null);
                  window.history.pushState({}, '', window.location.pathname);
                }}
                className="w-full bg-slate-50 text-slate-500 font-bold py-4 rounded-2xl text-[10px] uppercase tracking-widest border border-slate-100"
             >
                Xem danh sách kho hàng
             </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 bg-slate-50 overflow-hidden font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-8 max-w-sm w-full bg-white p-10 rounded-[40px] shadow-2xl shadow-indigo-100/50 border border-slate-100"
        >
            <div className="relative inline-block">
                <div className="absolute inset-0 bg-indigo-50 rounded-full blur-2xl opacity-60 scale-150"></div>
                <div className="h-20 w-20 bg-indigo-600 rounded-3xl flex items-center justify-center shadow-indigo-200 shadow-xl relative">
                  <Home className="h-10 w-10 text-white" />
                </div>
            </div>
            
            <div className="space-y-2">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">BĐS Pro</h1>
                <p className="text-slate-400 text-sm leading-relaxed">Hệ thống quản lý kho hàng chuyên nghiệp cho môi giới hiện đại.</p>
            </div>

            <button
              onClick={handleLogin}
              className="w-full flex items-center justify-center gap-3 bg-white border border-slate-200 p-4 rounded-2xl font-bold text-slate-700 shadow-sm hover:border-indigo-600 hover:text-indigo-600 transition-all active:scale-95"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="h-5 w-5" />
              Đăng nhập qua Google
            </button>

            <div className="pt-6">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em]">Private Network Only</span>
            </div>
        </motion.div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-24 lg:flex font-sans">
      <main className="flex-1 max-w-2xl mx-auto w-full lg:bg-white lg:min-h-screen lg:shadow-xl">
        {/* Banner Section */}
        <div className="relative h-48 w-full overflow-hidden shadow-sm">
          <img src={bannerUrl} className="h-full w-full object-cover" alt="Banner" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />
          
          <div className="absolute top-4 right-4 bg-white/10 backdrop-blur-md rounded-full px-4 py-2 border border-white/20">
             <button onClick={handleLogout} className="flex items-center gap-2 text-white text-xs font-bold uppercase tracking-wider">
               <LogOut className="h-3.5 w-3.5" /> Thoát
             </button>
          </div>

          <div className="absolute bottom-6 left-6 flex items-center gap-4">
             <div className="h-14 w-14 rounded-2xl border-2 border-white shadow-lg overflow-hidden bg-white">
                <img src={user.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg'} className="h-full w-full object-cover" alt="Avatar" />
             </div>
             <div>
                <h2 className="text-white font-bold text-base leading-tight uppercase tracking-tight">{user.displayName}</h2>
                <p className="text-white/60 text-[10px] font-medium tracking-wide">{user.email}</p>
             </div>
          </div>
        </div>

        {/* Search & Actions */}
        <div className="p-6 space-y-6">
           <div className="flex items-center gap-2">
             <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input 
                  placeholder="Tìm theo vị trí, mã số..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3.5 pl-11 pr-4 text-sm outline-none focus:border-indigo-300 focus:bg-white transition-all font-medium"
                />
             </div>
             <button className="h-[48px] w-[48px] bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center text-indigo-600 hover:bg-indigo-100 transition-colors">
               <Filter className="h-4 w-4" />
             </button>
           </div>

           <div className="flex items-center justify-between px-1">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-widest flex items-center gap-2">
                Kho Sản Phẩm
                <div className="h-1 w-1 bg-indigo-300 rounded-full"></div>
                <span className="text-indigo-400 font-bold">{properties.length}</span>
              </h3>
              <button 
                onClick={openNew}
                className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-indigo-100 active:scale-95 transition-all"
              >
                <Plus className="h-4 w-4" />
                Thêm mới
              </button>
           </div>

           {/* Property Grid */}
           <div className="grid gap-4">
               <AnimatePresence mode="popLayout">
                 {filteredProperties.map((p, idx) => (
                   <motion.div
                     key={p.id}
                     layout
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     exit={{ opacity: 0, scale: 0.95 }}
                     className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm hover:border-indigo-200 transition-all"
                   >
                     <div className="flex items-start justify-between">
                        <div className="flex gap-4">
                           <div className="h-12 w-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 font-bold text-[10px] flex-shrink-0 border border-slate-100 overflow-hidden px-1 text-center leading-tight">
                              {p.sku || (idx + 1).toString().padStart(2, '0')}
                           </div>
                           <div className="space-y-0.5">
                              <div className="flex items-center gap-2 mb-1">
                                 <span className={cn(
                                     "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                                     p.postStatus === 'posted' ? "bg-emerald-50 text-emerald-600" : "bg-indigo-50 text-indigo-600"
                                 )}>
                                     {p.postStatus === 'posted' ? 'Đã đăng FB' : 'Chưa đăng'}
                                 </span>
                              </div>
                              <h4 className="font-bold text-slate-800 text-sm line-clamp-1 uppercase tracking-tight">{p.address}</h4>
                              <div className="flex items-center gap-1 text-slate-400 text-xs font-medium">
                                 <MapPin className="h-3 w-3" />
                                 <span>{p.ward}</span>
                              </div>
                           </div>
                        </div>
                        
                        <div className="flex gap-2 relative z-10">
                           {deletingId === p.id ? (
                             <div className="flex items-center gap-1 bg-red-50 p-1 rounded-xl border border-red-100">
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   deleteProperty(p.id!);
                                 }}
                                 className="px-3 py-1.5 bg-red-600 text-white text-[10px] font-bold rounded-lg uppercase tracking-wider"
                               >
                                 Xoá
                               </button>
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setDeletingId(null);
                                 }}
                                 className="px-3 py-1.5 bg-white text-slate-500 text-[10px] font-bold rounded-lg uppercase tracking-wider border border-slate-200"
                               >
                                 Hủy
                               </button>
                             </div>
                           ) : (
                             <>
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   openEdit(p);
                                 }} 
                                 className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-indigo-600 transition-colors bg-slate-50 hover:bg-indigo-50 border border-slate-100 rounded-xl"
                                 title="Sửa"
                               >
                                  <Edit2 className="h-4 w-4" />
                               </button>
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setDeletingId(p.id!);
                                 }} 
                                 className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-red-500 transition-colors bg-slate-50 hover:bg-red-50 border border-slate-100 rounded-xl"
                                 title="Xoá"
                               >
                                  <Trash2 className="h-4 w-4" />
                               </button>
                             </>
                           )}
                        </div>
                     </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tight bg-emerald-50 text-emerald-700 border border-emerald-100">
                             <Coins className="h-3 w-3" /> {p.price || 'Thoả thuận'}
                          </span>
                          {p.ownershipType && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tight bg-amber-50 text-amber-700 border border-amber-100">
                               {p.ownershipType}
                            </span>
                          )}
                          {p.certificate && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tight bg-blue-50 text-blue-700 border border-blue-100">
                               <FileText className="h-3 w-3" /> {p.certificate}
                            </span>
                          )}
                          {[
                            { icon: Bed, label: `${p.bedrooms} PN` },
                            { icon: Bath, label: `${p.toilets} Toilet` },
                            { label: p.status, color: 'bg-white text-slate-600 border-slate-200' }
                          ].map((item, i) => (
                            <span key={i} className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tight border", item.color || "bg-white text-slate-600 border-slate-200")}>
                              {item.icon && <item.icon className="h-3 w-3" />}
                              {item.label}
                            </span>
                          ))}
                       </div>

                    {p.images && p.images.length > 0 && (
                      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-2 scrollbar-hide">
                         {p.images.slice(0, 4).map((img, i) => (
                           <div key={i} className="h-12 w-12 rounded-lg overflow-hidden flex-shrink-0 border border-slate-100">
                              <img src={img} className="h-full w-full object-cover" />
                           </div>
                         ))}
                         {p.images.length > 4 && (
                           <div className="h-12 w-12 rounded-lg bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-400 border border-slate-100">
                              +{p.images.length - 4}
                           </div>
                         )}
                      </div>
                    )}

                    <div className="mt-5 pt-3 border-t border-slate-50 flex items-center justify-between gap-2">
                       <p className="text-[10px] text-slate-400 font-medium italic line-clamp-1 flex-1">{p.description || 'Không có mô tả...'}</p>
                       <div className="flex items-center gap-1.5 flex-shrink-0">
                         <button 
                           onClick={() => {
                              setSelectedForShare(p);
                              setIsShareModalOpen(true);
                           }}
                           className="flex items-center justify-center h-9 w-9 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-all"
                           title="Chia sẻ hình ảnh"
                         >
                           <Share2 className="h-4 w-4" />
                         </button>
                         <button 
                           onClick={() => {
                              setSelectedForPost(p);
                              setIsDraftModalOpen(true);
                           }}
                           className="flex items-center gap-1.5 text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-2 rounded-lg transition-all uppercase tracking-wider shadow-sm"
                         >
                           <Facebook className="h-3.5 w-3.5" />
                           Chiến dịch FB
                         </button>
                       </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {filteredProperties.length === 0 && (
                <div className="text-center py-20 bg-white rounded-[32px] border-2 border-dashed border-slate-100">
                   <div className="bg-slate-50 h-16 w-16 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                     <Plus className="h-8 w-8 text-slate-200" />
                   </div>
                   <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                     {searchQuery ? 'Không tìm thấy kết quả' : 'Kho hàng trống'}
                   </p>
                </div>
              )}
           </div>
        </div>
      </main>

      {/* Floating Action Button - Mobile */}
      <button 
        onClick={openNew}
        className="fixed bottom-8 right-6 h-14 w-14 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-200 flex items-center justify-center text-white active:scale-90 transition-all z-40 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Modals */}
      <PropertyModal 
        isOpen={isPropertyModalOpen}
        onClose={() => setIsPropertyModalOpen(false)}
        onSave={saveProperty}
        initialData={editingProperty}
      />

      {selectedForShare && (
        <SharePreviewModal 
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          property={selectedForShare}
        />
      )}

      {selectedForPost && (
          <FacebookDraftModal 
            isOpen={isDraftModalOpen}
            onClose={() => setIsDraftModalOpen(false)}
            property={selectedForPost}
            onPosted={markAsPosted}
          />
      )}
    </div>
  );
}

function SharePreviewModal({ isOpen, onClose, property }: { isOpen: boolean, onClose: () => void, property: Property }) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);
  const [visibilities, setVisibilities] = useState({
    address: true,
    price: true,
    specs: true,
    description: true,
    footer: true
  });

  const [copyLinkSuccess, setCopyLinkSuccess] = useState(false);

  const handleCopyLink = async () => {
    const link = `${window.location.origin}${window.location.pathname}?p=${property.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopyLinkSuccess(true);
      setTimeout(() => setCopyLinkSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const handleDownload = async () => {
    if (!previewRef.current) return;
    setGenerating(true);
    try {
      // Ensure all images are loaded
      const images = Array.from(previewRef.current.getElementsByTagName('img')) as HTMLImageElement[];
      await Promise.all(images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      }));

      const dataUrl = await htmlToImage.toJpeg(previewRef.current, {
        backgroundColor: '#ffffff',
        quality: 0.95,
        width: 390,
        pixelRatio: 3,
        cacheBust: true,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        }
      });
      const link = document.createElement('a');
      link.download = `BDS-${property.sku || 'CATALOG'}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error generating image:', err);
      alert('Không thể tạo hình ảnh. Vui lòng thử lại.');
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!previewRef.current) return;
    setGenerating(true);
    try {
      // Ensure all images are loaded
      const images = Array.from(previewRef.current.getElementsByTagName('img')) as HTMLImageElement[];
      await Promise.all(images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      }));

      const dataUrl = await htmlToImage.toJpeg(previewRef.current, {
        backgroundColor: '#ffffff',
        quality: 0.95,
        width: 390,
        pixelRatio: 3,
        cacheBust: true,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        }
      });
      
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `bds-${property.sku}.jpg`, { type: 'image/jpeg' });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
        });
      } else {
        const link = document.createElement('a');
        link.download = `BDS-${property.sku || 'CATALOG'}.jpg`;
        link.href = dataUrl;
        link.click();
        alert('Máy của bạn không hỗ trợ chia sẻ hình ảnh trực tiếp. Đã tự động tải ảnh về.');
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error('Error sharing:', err);
      alert('Lỗi khi chia sẻ hình ảnh. Vui lòng thử lại.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0f172a]/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="relative w-full max-w-[420px] bg-white rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="p-6 border-b border-[#f1f5f9] flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-20">
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-[#6366f1] uppercase tracking-[0.2em]">Preview</span>
                <h3 className="font-bold text-[#1e293b] text-lg">Chia sẻ sản phẩm</h3>
              </div>
              <button 
                onClick={onClose} 
                className="h-10 w-10 flex items-center justify-center rounded-full bg-[#f8fafc] text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#1e293b] transition-all"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Visibility Settings */}
            <div className="px-6 py-3 bg-white border-b border-[#f1f5f9] flex gap-2 overflow-x-auto scrollbar-hide no-scrollbar flex-shrink-0">
              <button
                onClick={handleCopyLink}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all whitespace-nowrap flex items-center justify-center gap-1.5 leading-none min-h-[28px]",
                  copyLinkSuccess ? "bg-emerald-500 text-white border-emerald-500" : "bg-indigo-50 text-indigo-600 border-indigo-100"
                )}
              >
                {copyLinkSuccess ? <Check className="h-3 w-3" /> : <LinkIcon className="h-3 w-3" />}
                <span>{copyLinkSuccess ? 'Đã copy link' : 'Copy Link Share'}</span>
              </button>
              <div className="w-[1px] h-4 bg-slate-100 mx-1 self-center" />
              {Object.entries(visibilities).map(([key, value]) => (
                <button
                  key={key}
                  onClick={() => setVisibilities(prev => ({ ...prev, [key as keyof typeof visibilities]: !value }))}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all whitespace-nowrap flex items-center justify-center leading-none min-h-[28px]",
                    value 
                      ? "bg-[#6366f1] text-white border-[#6366f1] shadow-[0_4px_12px_rgba(99,102,241,0.2)]" 
                      : "bg-[#f8fafc] text-[#64748b] border-[#e2e8f0]"
                  )}
                >
                  <span>
                    {key === 'address' ? 'Địa chỉ' : 
                     key === 'price' ? 'Giá' : 
                     key === 'specs' ? 'Thông số' : 
                     key === 'description' ? 'Mô tả' : 'Liên hệ'}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#f8fafc] custom-scrollbar">
              <div 
                ref={previewRef}
                className="w-full bg-white shadow-[0_20px_50px_rgba(0,0,0,0.08)] overflow-hidden"
                style={{ width: '390px', margin: '0 auto', backgroundColor: '#ffffff' }}
              >
                <SharePreviewContent property={property} visibilities={visibilities} />
              </div>
            </div>

            <div className="p-6 bg-white border-t border-[#f1f5f9] grid grid-cols-2 gap-4 flex-shrink-0">
              <button 
                onClick={handleDownload}
                disabled={generating}
                className="flex items-center justify-center gap-3 bg-[#f8fafc] text-[#475569] p-4 rounded-[20px] font-black text-sm border border-[#e2e8f0] hover:bg-[#f1f5f9] transition-all"
              >
                {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
                Tải ảnh
              </button>
              <button 
                onClick={handleShare}
                disabled={generating}
                className="flex items-center justify-center gap-3 bg-[#6366f1] text-white p-4 rounded-[20px] font-black text-sm shadow-xl shadow-indigo-100 hover:bg-[#4f46e5] hover:-translate-y-0.5 transition-all active:translate-y-0"
              >
                {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Share2 className="h-5 w-5" />}
                Gửi Zalo/FB
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function SharePreviewContent({ property, visibilities }: { property: Property, visibilities: any }) {
  return (
    <>
      {/* Header Section */}
      <div style={{ position: 'relative', height: '320px', overflow: 'hidden' }}>
        {property.images && property.images[0] ? (
          <img 
            src={property.images[0]} 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
            crossOrigin="anonymous"
          />
        ) : (
          <div style={{ width: '100%', height: '100%', backgroundColor: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Home style={{ height: '64px', width: '64px', color: 'rgba(255, 255, 255, 0.3)' }} />
          </div>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.4) 60%, transparent 100%)' }} />
        
          <div style={{ position: 'absolute', top: '16px', left: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ height: '40px', width: '40px', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
                  <Home style={{ height: '20px', width: '20px', color: '#6366f1' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '9px', fontWeight: 900, color: 'rgba(255, 255, 255, 0.7)', textTransform: 'uppercase', letterSpacing: '0.2em', lineHeight: 1 }}>BĐS PRO PLATFORM</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '-0.025em' }}>HIẾU NGUYỄN</span>
                </div>
              </div>
            </div>

        <div style={{ position: 'absolute', bottom: '24px', left: '24px', right: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <span style={{ padding: '4px 12px', borderRadius: '6px', backgroundColor: '#6366f1', color: '#ffffff', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.2em', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
              {property.sku || 'MÃ SP'}
            </span>
            {property.ownershipType && (
              <span style={{ padding: '4px 12px', borderRadius: '6px', backgroundColor: '#f59e0b', color: '#ffffff', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.2em', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
                {property.ownershipType}
              </span>
            )}
          </div>
          {visibilities.address && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <h2 style={{ color: '#ffffff', fontWeight: 900, fontSize: '24px', lineHeight: 1.2, textTransform: 'uppercase', margin: 0 }}>{property.address}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', color: 'rgba(255, 255, 255, 0.8)' }}>
                <MapPin style={{ height: '12px', width: '12px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{property.ward}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '32px', backgroundColor: '#ffffff' }}>
        {/* Price Banner */}
        {visibilities.price && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', padding: '20px', borderRadius: '24px', border: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
              <p style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>Giá niêm yết</p>
              <p style={{ fontSize: '28px', fontWeight: 900, color: '#6366f1', letterSpacing: '-0.025em', margin: 0 }}>{property.price || 'LIÊN HỆ'}</p>
            </div>
            <div style={{ height: '48px', width: '48px', backgroundColor: '#ffffff', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)', color: '#6366f1' }}>
              <Coins style={{ height: '24px', width: '24px' }} />
            </div>
          </div>
        )}

        {/* Property Specs Grid */}
        {visibilities.specs && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '20px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ height: '36px', width: '36px', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
                <Bed style={{ height: '20px', width: '20px' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>Phòng ngủ</p>
                <p style={{ fontSize: '14px', fontWeight: 900, color: '#1e293b', margin: 0 }}>{property.bedrooms} Phòng</p>
              </div>
            </div>
            <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '20px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ height: '36px', width: '36px', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
                <Bath style={{ height: '20px', width: '20px' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>Phòng tắm</p>
                <p style={{ fontSize: '14px', fontWeight: 900, color: '#1e293b', margin: 0 }}>{property.toilets} Toilet</p>
              </div>
            </div>
            <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '20px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ height: '36px', width: '36px', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
                <FileText style={{ height: '20px', width: '20px' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>Giấy chứng nhận</p>
                <p style={{ fontSize: '11px', fontWeight: 900, color: '#1e293b', textTransform: 'uppercase', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{property.certificate || 'ĐANG CẬP NHẬT'}</p>
              </div>
            </div>
            <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '20px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ height: '36px', width: '36px', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
                <Search style={{ height: '20px', width: '20px' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>Hiện trạng</p>
                <p style={{ fontSize: '11px', fontWeight: 900, color: '#1e293b', textTransform: 'uppercase', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{property.status || 'TRỐNG'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Description */}
        {visibilities.description && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ height: '1px', flex: 1, backgroundColor: '#f1f5f9' }} />
              <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.2em', margin: 0 }}>Mô tả sản phẩm</p>
              <div style={{ height: '1px', flex: 1, backgroundColor: '#f1f5f9' }} />
            </div>
            <div style={{ 
              fontSize: '13px', 
              color: '#475569', 
              lineHeight: 1.6, 
              fontWeight: 700, 
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              margin: 0,
              backgroundColor: '#fcfcfc',
              padding: '12px',
              borderRadius: '12px'
            }}>
              {property.description || 'Vui lòng liên hệ để nhận được thông tin chi tiết nhất về sản phẩm này.'}
            </div>
          </div>
        )}

        {/* Footer */}
        {visibilities.footer && (
          <div style={{ paddingTop: '32px', borderTop: '2px dashed #f1f5f9' }}>
            <div style={{ padding: '24px', borderRadius: '28px', background: 'linear-gradient(to bottom right, #6366f1, #4f46e5)', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <p style={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.2em', color: 'rgba(255, 255, 255, 0.8)', margin: 0 }}>Chuyên viên tư vấn</p>
                  <p style={{ fontSize: '20px', fontWeight: 900, letterSpacing: '-0.025em', color: '#ffffff', margin: 0 }}>HIẾU NGUYỄN</p>
                  <p style={{ fontSize: '11px', fontWeight: 800, color: '#ffffff', margin: 0, opacity: 0.9 }}>0846 688 788 - 0839 6868 72</p>
                </div>
                <div style={{ height: '44px', width: '44px', backgroundColor: 'rgba(255, 255, 255, 0.2)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255, 255, 255, 0.3)', color: '#ffffff' }}>
                  <Plus style={{ height: '24px', width: '24px' }} />
                </div>
              </div>
            </div>
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', opacity: 0.5 }}>
              <span style={{ height: '0.5px', width: '24px', backgroundColor: '#94a3b8' }} />
              <span style={{ fontSize: '7px', color: '#64748b', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.15em' }}>POWER BY HIEU NGUYEN TỨ HỶ TEAM</span>
              <span style={{ height: '0.5px', width: '24px', backgroundColor: '#94a3b8' }} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}