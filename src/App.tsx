import { useState, useEffect, useMemo } from 'react';
import { 
  auth, 
  db, 
  signInWithGoogle, 
  logout 
} from './firebase';
import { 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  doc,
  setDoc
} from 'firebase/firestore';
import { Product, Interaction } from './types';
import { INITIAL_PRODUCTS } from './constants';
import { getRecommendations } from './services/geminiService';
import { 
  ShoppingBag, 
  User as UserIcon, 
  LogOut, 
  Search, 
  Heart, 
  Sparkles,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  const [recommending, setRecommending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Initialize products in Firestore if needed (one-time setup)
  useEffect(() => {
    const initProducts = async () => {
      for (const p of INITIAL_PRODUCTS) {
        await setDoc(doc(db, 'products', p.id), p, { merge: true });
      }
    };
    initProducts();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setInteractions([]);
      setRecommendedIds([]);
      return;
    }

    const q = query(
      collection(db, 'interactions'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Interaction[];
      setInteractions(data);
    }, (error) => {
      console.error("Firestore Error: ", error);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (user && interactions.length > 0) {
      const fetchRecs = async () => {
        setRecommending(true);
        const ids = await getRecommendations(interactions, INITIAL_PRODUCTS);
        setRecommendedIds(ids);
        setRecommending(false);
      };
      
      // Debounce recommendations
      const timer = setTimeout(fetchRecs, 2000);
      return () => clearTimeout(timer);
    } else if (user && interactions.length === 0) {
      setRecommendedIds(INITIAL_PRODUCTS.slice(0, 4).map(p => p.id));
    }
  }, [user, interactions]);

  const trackInteraction = async (productId: string, type: 'click' | 'order') => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'interactions'), {
        userId: user.uid,
        productId,
        type,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error tracking interaction", error);
    }
  };

  const categories = ['All', ...Array.from(new Set(INITIAL_PRODUCTS.map(p => p.category)))];

  const filteredProducts = useMemo(() => {
    return INITIAL_PRODUCTS.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, activeCategory]);

  const recommendedProducts = useMemo(() => {
    return recommendedIds
      .map(id => INITIAL_PRODUCTS.find(p => p.id === id))
      .filter((p): p is Product => !!p);
  }, [recommendedIds]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-stone-200">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-stone-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-stone-900 rounded-full flex items-center justify-center text-white font-bold text-xl">
            F
          </div>
          <span className="text-xl font-serif italic tracking-tight">Fashion&Fusion</span>
        </div>

        <div className="flex-1 max-w-md mx-12 hidden md:block">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text" 
              placeholder="Search accessories..."
              className="w-full bg-stone-100 border-none rounded-full py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-stone-200 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 group cursor-pointer">
                <img src={user.photoURL || ''} alt="" className="w-8 h-8 rounded-full border border-stone-200" />
                <span className="text-sm font-medium hidden sm:block">{user.displayName}</span>
              </div>
              <button 
                onClick={logout}
                className="p-2 hover:bg-stone-100 rounded-full transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5 text-stone-500" />
              </button>
            </div>
          ) : (
            <button 
              onClick={signInWithGoogle}
              className="bg-stone-900 text-white px-6 py-2 rounded-full text-sm font-medium hover:bg-stone-800 transition-all active:scale-95"
            >
              Sign In
            </button>
          )}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <section className="mb-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-6xl md:text-8xl font-serif leading-[0.9] mb-6">
                Elevate Your <br />
                <span className="italic text-stone-400">Everyday</span> Style.
              </h1>
              <p className="text-stone-500 text-lg max-w-md mb-8">
                Discover curated fashion accessories tailored to your unique taste. 
                Our AI learns what you love to bring you the perfect match.
              </p>
              <div className="flex gap-4">
                <button className="bg-stone-900 text-white px-8 py-4 rounded-full font-medium flex items-center gap-2 group hover:gap-4 transition-all">
                  Explore Collection <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl">
              <img 
                src="https://images.unsplash.com/photo-1492707892479-7bc8d5a4ee93?auto=format&fit=crop&w=1000&q=80" 
                alt="Fashion" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
            </div>
          </div>
        </section>

        {/* AI Recommendations */}
        {user && (
          <section className="mb-20">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-amber-500" />
                <h2 className="text-3xl font-serif italic">Picked For You</h2>
              </div>
              {recommending && (
                <div className="flex items-center gap-2 text-stone-400 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Updating recommendations...
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <AnimatePresence mode="popLayout">
                {recommendedProducts.map((product) => (
                  <ProductCard 
                    key={`rec-${product.id}`} 
                    product={product} 
                    onAction={(type) => trackInteraction(product.id, type)}
                    isRecommended
                  />
                ))}
              </AnimatePresence>
            </div>
          </section>
        )}

        {/* All Products */}
        <section>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
            <h2 className="text-4xl font-serif">The Collection</h2>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-6 py-2 rounded-full text-sm font-medium transition-all",
                    activeCategory === cat 
                      ? "bg-stone-900 text-white" 
                      : "bg-white border border-stone-200 text-stone-600 hover:border-stone-400"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {filteredProducts.map((product) => (
              <ProductCard 
                key={product.id} 
                product={product} 
                onAction={(type) => trackInteraction(product.id, type)}
              />
            ))}
          </div>
          
          {filteredProducts.length === 0 && (
            <div className="text-center py-20">
              <p className="text-stone-400 italic">No products found matching your search.</p>
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-stone-200 py-20 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 bg-stone-900 rounded-full flex items-center justify-center text-white font-bold">F</div>
              <span className="text-xl font-serif italic">Fashion&Fusion</span>
            </div>
            <p className="text-stone-500 max-w-sm">
              Your personal fashion curator, powered by AI. We believe style should be as unique as you are.
            </p>
          </div>
          <div>
            <h4 className="font-bold mb-6 text-sm uppercase tracking-widest">Shop</h4>
            <ul className="space-y-4 text-stone-500 text-sm">
              <li><a href="#" className="hover:text-stone-900 transition-colors">All Products</a></li>
              <li><a href="#" className="hover:text-stone-900 transition-colors">New Arrivals</a></li>
              <li><a href="#" className="hover:text-stone-900 transition-colors">Best Sellers</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-6 text-sm uppercase tracking-widest">Support</h4>
            <ul className="space-y-4 text-stone-500 text-sm">
              <li><a href="#" className="hover:text-stone-900 transition-colors">Contact Us</a></li>
              <li><a href="#" className="hover:text-stone-900 transition-colors">Shipping Info</a></li>
              <li><a href="#" className="hover:text-stone-900 transition-colors">Returns</a></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ProductCard({ 
  product, 
  onAction,
  isRecommended = false 
}: { 
  product: Product; 
  onAction: (type: 'click' | 'order') => void;
  isRecommended?: boolean;
}) {
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="group"
    >
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden mb-4 bg-stone-200">
        <img 
          src={product.imageUrl} 
          alt={product.name} 
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          onClick={() => onAction('click')}
        />
        <button 
          onClick={() => onAction('click')}
          className="absolute top-4 right-4 p-2 bg-white/80 backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-white"
        >
          <Heart className="w-4 h-4" />
        </button>
        {isRecommended && (
          <div className="absolute top-4 left-4 px-3 py-1 bg-amber-400 text-amber-950 text-[10px] font-bold uppercase tracking-wider rounded-full shadow-lg">
            AI Pick
          </div>
        )}
      </div>
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-medium text-stone-900 group-hover:underline cursor-pointer" onClick={() => onAction('click')}>
            {product.name}
          </h3>
          <p className="text-sm text-stone-500">{product.category}</p>
        </div>
        <p className="font-serif italic">${product.price}</p>
      </div>
      <button 
        onClick={() => onAction('order')}
        className="w-full mt-4 py-3 border border-stone-200 rounded-xl text-sm font-medium hover:bg-stone-900 hover:text-white hover:border-stone-900 transition-all active:scale-95 flex items-center justify-center gap-2"
      >
        <ShoppingBag className="w-4 h-4" /> Add to Cart
      </button>
    </motion.div>
  );
}
