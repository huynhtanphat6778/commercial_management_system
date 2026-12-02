import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { api } from './api/mockApi';
import { catalogApi } from './api/catalogApi';
import { FlaskApiError, flaskAuthApi, type CustomerProfile, type FlaskOrder, type FlaskUser } from './api/flaskAuthApi';
import type {
  AdminMetrics,
  Cart,
  InventoryItem,
  Order,
  PosCart,
  PosProduct,
  PosReceipt,
  PosSession,
  Product,
  ProductVariant,
  PurchaseOrder,
} from './api/types';
import {
  Badge,
  BrandLogo,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  ScreenHeading,
  Select,
  Table,
  Toast,
} from './components/ui';
const LookbookPage = lazy(() => import('./components/LookbookPage'));

type Workspace = 'store' | 'pos' | 'admin';
type ProductGender = '' | 'Nam' | 'Nữ';
type OrbitCategory = 'Áo' | 'Áo khoác' | 'Quần';
type StorePage = 'catalog' | 'product' | 'cart' | 'checkout' | 'account' | 'login' | 'register' | 'flaskOrders' | 'orders' | 'looks';
type AdminPage = 'overview' | 'products' | 'inventory' | 'orders' | 'purchases' | 'reports';
const basicColors = ['Be', 'Đen', 'Đỏ', 'Nâu', 'Trắng', 'Xám', 'Xanh'];
const colorKeywordsByBasicColor: Record<string, string[]> = {
  Be: ['be', 'kem', 'beige', 'cream'],
  Đen: ['đen', 'black'],
  Đỏ: ['đỏ', 'red'],
  Nâu: ['nâu', 'brown'],
  Trắng: ['trắng', 'white'],
  Xám: ['xám', 'gray', 'grey', 'charcoal'],
  Xanh: ['xanh', 'blue', 'navy', 'olive', 'green'],
};

function matchesBasicColor(color: string, basicColor: string) {
  const keywords = colorKeywordsByBasicColor[basicColor];
  const normalizedColor = color.toLocaleLowerCase('vi');
  return keywords?.some((keyword) => normalizedColor.includes(keyword)) ?? false;
}

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

function money(amount: number) {
  return currencyFormatter.format(amount);
}

function useApiRequest<T>(request: () => Promise<T>, dependencies: readonly unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    request()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Vui lòng thử lại sau.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [...dependencies, attempt]);

  return { data, loading, error, retry: () => setAttempt((value) => value + 1), setData };
}

function isCatalogApiNotFound(reason: unknown) {
  return reason instanceof FlaskApiError && reason.status === 404;
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>('store');
  const [productGender, setProductGender] = useState<ProductGender>('');
  const [storePage, setStorePage] = useState<StorePage>('catalog');
  const [adminPage, setAdminPage] = useState<AdminPage>('overview');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const authPage = workspace === 'store' && (storePage === 'login' || storePage === 'register');

  const notify = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => setToastMessage(''), 3000);
  };

  const selectProductGender = (gender: ProductGender) => {
    setWorkspace('store');
    setStorePage('catalog');
    setProductGender(gender);
  };

  const openCatalogSearch = () => {
    setWorkspace('store');
    setStorePage('catalog');
    window.setTimeout(() => {
      const searchInput = document.querySelector<HTMLInputElement>('.filter-search input');
      searchInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInput?.focus();
    }, 0);
  };

  return (
    <div className={`app app--${workspace}${authPage ? ' app--auth' : ''}`}>
      <header className="topbar">
        <button className="brand-lockup" onClick={() => selectProductGender('')} aria-label="Về trang sản phẩm">
          <BrandLogo />
        </button>

        <nav className="workspace-switch" aria-label="Điều hướng chính">
          <button className={workspace === 'store' && storePage === 'catalog' && productGender === '' ? 'is-active' : ''} aria-pressed={workspace === 'store' && storePage === 'catalog' && productGender === ''} onClick={() => selectProductGender('')}>Trang chủ</button>
          <button className={workspace === 'store' && storePage === 'looks' ? 'is-active' : ''} aria-pressed={workspace === 'store' && storePage === 'looks'} onClick={() => setStorePage('looks')}>Combo</button>
          <button className={workspace === 'store' && storePage === 'catalog' && productGender === 'Nam' ? 'is-active' : ''} aria-pressed={workspace === 'store' && storePage === 'catalog' && productGender === 'Nam'} onClick={() => selectProductGender('Nam')}>Nam</button>
          <button className={workspace === 'store' && storePage === 'catalog' && productGender === 'Nữ' ? 'is-active' : ''} aria-pressed={workspace === 'store' && storePage === 'catalog' && productGender === 'Nữ'} onClick={() => selectProductGender('Nữ')}>Nữ</button>
        </nav>

        {workspace === 'store' ? (
          <nav className="store-links" aria-label="Điều hướng cửa hàng">
            <button className="store-icon-button" type="button" aria-label="Tìm kiếm sản phẩm" title="Tìm kiếm" onClick={openCatalogSearch}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </button>
            <button className="store-icon-button" type="button" aria-label="Tài khoản" title="Tài khoản" onClick={() => setStorePage('account')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7.5" r="4" />
                <path d="M4.5 21v-1.5a7.5 7.5 0 0 1 15 0V21Z" />
              </svg>
            </button>
            <button className="store-icon-button" type="button" aria-label="Giỏ hàng" title="Giỏ hàng" onClick={() => setStorePage('cart')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 8h14l1 13H4L5 8Z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            </button>
          </nav>
        ) : (
          <div className="topbar__meta">
            <span className="status-dot" />
            <span>{workspace === 'pos' ? 'Quầy bán hàng' : 'Không gian quản trị'}</span>
          </div>
        )}
      </header>

      {workspace === 'store' && (
        <div className="announcement-bar" role="note">
          <span className="announcement-bar__label">LÀNH · EVERYDAY WEAR</span>
          <span>Mặc điều mình thấy là lành.</span>
          <span aria-hidden="true">✦</span>
        </div>
      )}

      {workspace === 'store' && (
        <StoreWorkspace
          page={storePage}
          setPage={setStorePage}
          productGender={productGender}
          productId={selectedProductId}
          setProductId={setSelectedProductId}
          notify={notify}
          onRoleLogin={(user) => { if (user.role === 'manager') window.location.assign('/manager'); else if (user.role === 'employee') window.location.assign('/employee'); }}
        />
      )}
      {workspace === 'store' && <StoreFooter />}
      {workspace === 'pos' && <PosWorkspace notify={notify} />}
      {workspace === 'admin' && <AdminWorkspace page={adminPage} setPage={setAdminPage} />}
      <Toast message={toastMessage} />
    </div>
  );
}

const orbitArtworkScales: Record<string, number> = {
  'p-atelier-shirt': 1.2,
  'p-midi-dress': 0.83,
  'p-tailored-trousers': 1.01,
  'p-overshirt': 1.14,
  'p-rib-tee': 0.79,
  'p-linen-blazer': 0.83,
  'p-pleated-skirt': 1.01,
  'p-knit-vest': 1.17,
};

const catalogArtworkScales: Record<string, number> = {
  'p-atelier-shirt': 1.3,
  'p-midi-dress': 0.87,
  'p-tailored-trousers': 1.09,
  'p-overshirt': 1.4,
  'p-rib-tee': 0.8,
  'p-linen-blazer': 0.85,
  'p-pleated-skirt': 1.09,
  'p-knit-vest': 1.35,
};

function ProductArtwork({ product, large = false, whiteBackground = false, orbit = false }: { product: Product; large?: boolean; whiteBackground?: boolean; orbit?: boolean }) {
  const productImages: Record<string, string> = {
    'p-atelier-shirt': '/assets/products/jacket-cream-cutout.png',
    'p-midi-dress': '/assets/products/blouse-navy-cutout.png',
    'p-tailored-trousers': '/assets/products/trousers-white-cutout.png',
    'p-overshirt': '/assets/products/jacket-brown-cutout.png',
    'p-rib-tee': '/assets/products/top-navy-cutout.png',
    'p-linen-blazer': '/assets/products/jacket-beige-cutout.png',
    'p-pleated-skirt': '/assets/products/skirt-brown-cutout.png',
    'p-knit-vest': '/assets/products/jacket-green-cutout.png',
    'p-relaxed-chino': '/assets/products/jeans-blue-cutout.png',
    'p-silk-scarf': '/assets/products/skirt-white-cutout.png',
  };

  const imageUrl = product.imageUrl ?? productImages[product.id];
  const imageScale = orbit
    ? orbitArtworkScales[product.id] ?? 1.15
    : whiteBackground && !large ? catalogArtworkScales[product.id] ?? 1 : 1;
  if (imageUrl) {
    return (
      <div className={`artwork artwork--cutout ${large ? 'artwork--large' : ''}`} style={{ backgroundColor: whiteBackground ? '#fff' : product.artworkColor }}>
        <img src={imageUrl} alt={product.name} loading="lazy" style={imageScale === 1 ? undefined : { transform: `scale(${imageScale})` }} />
      </div>
    );
  }

  const garmentClass = product.category === 'Đầm' || product.category === 'Váy & Đầm'
    ? 'garment--dress'
    : product.category === 'Chân váy'
      ? 'garment--skirt'
      : product.category === 'Quần'
        ? 'garment--trousers'
        : product.category === 'Áo khoác'
          ? 'garment--jacket'
          : 'garment--shirt';
  const illustrationClass = product.id === 'p-k20-20' ? ' artwork--clean-illustration' : '';

  return (
    <div className={`artwork${illustrationClass} ${large ? 'artwork--large' : ''}`} style={{ backgroundColor: whiteBackground ? '#fff' : product.artworkColor }} aria-hidden="true">
      <span className="artwork__sun" />
      <span className="artwork__caption">{product.category} · LÀNH</span>
      <span className={`garment ${garmentClass}`} />
      <span className="artwork__shadow" />
    </div>
  );
}

function StoreWorkspace({
  page,
  setPage,
  productGender,
  productId,
  setProductId,
  notify,
  onRoleLogin,
}: {
  page: StorePage;
  setPage: (page: StorePage) => void;
  productGender: ProductGender;
  productId: string;
  setProductId: (id: string) => void;
  notify: (message: string) => void;
  onRoleLogin: (user: FlaskUser) => void;
}) {
  const [confirmation, setConfirmation] = useState<Order | null>(null);
  const requireCustomer = () => {
    sessionStorage.setItem('storefront-auth-next', page);
    notify('Vui lòng đăng nhập hoặc đăng ký để tiếp tục.');
    setPage('login');
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [page]);

  if (page === 'looks') return (
    <Suspense fallback={<main className="page-wrap"><LoadingState label="Đang tải lookbook" /></main>}>
      <LookbookPage
        notify={notify}
        onNavigateToCatalog={() => setPage('catalog')}
        onSelectProduct={(id) => {
          setProductId(id);
          setPage('product');
        }}
      />
    </Suspense>
  );
  if (page === 'product') {
    return <ProductDetailPage
      productId={productId}
      onBack={() => setPage('catalog')}
      onLoginRequired={requireCustomer}
      onAdded={() => {
        setPage('cart');
        notify("Đã thêm sản phẩm vào giỏ hàng.");
      }}
      onBuyNow={() => {
        setConfirmation(null);
        setPage('checkout');
      }}
    />;
  }
  if (page === 'cart') return <CartPage onLoginRequired={requireCustomer} onCheckout={() => {
    setConfirmation(null);
    setPage('checkout');
  }} />;
  if (page === 'checkout') return <CheckoutPage confirmation={confirmation} onPlaced={setConfirmation} onContinue={() => setPage('catalog')} onLoginRequired={requireCustomer} />;
  if (page === 'account') return <AccountHomePage onLogin={() => setPage('login')} onRegister={() => setPage('register')} onOrders={() => setPage('flaskOrders')} onShop={() => setPage('catalog')} onLoggedOut={() => setPage('login')} />;
  if (page === 'login' || page === 'register') return <CustomerAuthPage initialMode={page} onAuthenticated={(user) => { onRoleLogin(user); const next = sessionStorage.getItem('storefront-auth-next'); sessionStorage.removeItem('storefront-auth-next'); setPage(next === 'cart' || next === 'checkout' || next === 'product' ? next : 'account'); notify('\u0110\u0103ng nh\u1eadp th\u00e0nh c\u00f4ng.'); }} onRegistered={() => { setPage('login'); notify('\u0110\u0103ng k\u00fd th\u00e0nh c\u00f4ng. M\u1eddi b\u1ea1n \u0111\u0103ng nh\u1eadp.'); }} />;
  if (page === 'flaskOrders') return <FlaskOrderHistoryPage onLogin={() => setPage('login')} />;
  if (page === 'orders') return <OrderHistoryPage />;
  return <CatalogPage gender={productGender} notify={notify} onLoginRequired={requireCustomer} onSelect={(id) => {
    setProductId(id);
    setPage('product');
  }} />;
}

function AccountHomePage({ onLogin, onRegister, onOrders, onShop, onLoggedOut }: { onLogin: () => void; onRegister: () => void; onOrders: () => void; onShop: () => void; onLoggedOut: () => void }) {
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    flaskAuthApi.profile()
      .then(({ profile: result }) => { if (active) { setProfile(result); setAuthRequired(false); } })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof FlaskApiError && reason.status === 401) onLogin();
        else setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;
    setError(''); setMessage('');
    try {
      const result = await flaskAuthApi.saveProfile(profile);
      setProfile(result.profile);
      setMessage('Đã lưu hồ sơ.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không lưu được hồ sơ.');
    }
  };

  const logout = async () => {
    try { await flaskAuthApi.logout(); setProfile(null); setAuthRequired(true); onLoggedOut(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không đăng xuất được.'); }
  };

  return (
    <main className="page-wrap">
      <ScreenHeading eyebrow="TÀI KHOẢN" title="Tài khoản của bạn" description="Hồ sơ và hoạt động mua sắm được lưu trong tài khoản Flask của bạn." />
      {loading && <LoadingState label="Đang tải tài khoản" />}
      {error && <ErrorState message={error} onRetry={() => window.location.reload()} />}
      {!loading && authRequired && (
        <section className="panel-card account-panel">
          <p className="eyebrow">ĐĂNG NHẬP ĐỂ TIẾP TỤC</p>
          <h2 className="section-title">Chào mừng bạn đến với lành</h2>
          <p className="muted-note">Đăng nhập để quản lý hồ sơ, xem đơn hàng và theo dõi giao hàng.</p>
          <div className="account-panel__actions">
            <Button onClick={onLogin}>Đăng nhập</Button>
            <Button variant="secondary" onClick={onRegister}>Tạo tài khoản</Button>
          </div>
        </section>
      )}
      {!loading && profile && (
        <div className="account-layout">
          <section className="panel-card">
            <div className="panel-card__head">
              <div><p className="eyebrow">HỒ SƠ</p><h2 className="section-title">{profile.fullName || profile.username}</h2></div>
              <span className="muted-note">@{profile.username} · {profile.role}</span>
            </div>
            <form className="account-form" onSubmit={save}>
              <Input label="Họ và tên" value={profile.fullName} required onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} />
              <Input label="Email" value={profile.email} disabled readOnly />
              <Input label="Số điện thoại" value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
              <label className="account-field"><span>Địa chỉ</span><textarea value={profile.address || ''} rows={3} onChange={(event) => setProfile({ ...profile, address: event.target.value })} /></label>
              {message && <p className="inline-success" role="status">{message}</p>}
              {error && <p className="inline-error" role="alert">{error}</p>}
              <div className="account-panel__actions"><Button type="submit">Lưu hồ sơ</Button><Button type="button" variant="quiet" onClick={onOrders}>Lịch sử đơn hàng</Button><Button type="button" variant="quiet" onClick={logout}>Đăng xuất</Button></div>
            </form>
          </section>
          <section className="panel-card">
            <p className="eyebrow">MUA SẮM</p><h2 className="section-title">Tiếp tục khám phá</h2>
            <p className="muted-note">Xem bộ sưu tập và các sản phẩm mới của lành.</p>
            <Button variant="secondary" onClick={onShop}>Quay lại cửa hàng</Button>
          </section>
        </div>
      )}
    </main>
  );
}

function CustomerAuthPage({ initialMode, onAuthenticated, onRegistered }: { initialMode: 'login' | 'register'; onAuthenticated: (user: FlaskUser) => void; onRegistered: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  return (
    <main className="auth-shell">
      <header className="auth-shell__heading">
        <p className="eyebrow">L&#192;NH &#183; EVERYDAY WEAR</p>
        <BrandLogo variant="auth" />
        <p>{mode === 'login' ? '\u0110\u0103ng nh\u1eadp \u0111\u1ec3 b\u1eaft \u0111\u1ea7u' : 'T\u1ea1o t\u00e0i kho\u1ea3n \u0111\u1ec3 b\u1eaft \u0111\u1ea7u'}</p>
      </header>
      <div className="auth-panels auth-panels--single">
        <section className="auth-panel" aria-label={mode === 'login' ? '\u0110\u0103ng nh\u1eadp' : '\u0110\u0103ng k\u00fd'}>
          {mode === 'login'
            ? <CustomerLoginPage onAuthenticated={onAuthenticated} onRegister={() => setMode('register')} />
            : <CustomerRegisterPage onRegistered={onRegistered} onLogin={() => setMode('login')} />}
        </section>
      </div>
      <p className="auth-shell__footer">T&#224;i kho&#7843;n &#273;&#432;&#7907;c b&#7843;o v&#7879; b&#7857;ng x&#225;c th&#7921;c b&#7843;o m&#7853;t.</p>
    </main>
  );
}

function CustomerLoginPage({ onAuthenticated, onRegister }: { onAuthenticated: (user: FlaskUser) => void; onRegister: () => void }) {
  const [username, setUsername] = useState(() => localStorage.getItem('storefront-login-id') || '');
  const [rememberId, setRememberId] = useState(() => localStorage.getItem('storefront-remember-id') === 'yes');
  const [password, setPassword] = useState('');
  const [passwordStep, setPasswordStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (!passwordStep) { setPasswordStep(true); return; }
    setSubmitting(true);
    try {
      const result = await flaskAuthApi.login(username, password);
      if (rememberId) { localStorage.setItem('storefront-login-id', username); localStorage.setItem('storefront-remember-id', 'yes'); }
      else { localStorage.removeItem('storefront-login-id'); localStorage.removeItem('storefront-remember-id'); }
      onAuthenticated(result.user);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : '\u0110\u0103ng nh\u1eadp kh\u00f4ng th\u00e0nh c\u00f4ng.'); }
    finally { setSubmitting(false); }
  };
  return (
    <div className="auth-embedded auth-login-content">
      <form className="panel-card account-form auth-card" onSubmit={submit}>
        <Input label={'Email ho\u1eb7c t\u00ean \u0111\u0103ng nh\u1eadp'} autoComplete="username" value={username} required onChange={(event) => setUsername(event.target.value)} />
        {passwordStep && <Input label={'M\u1eadt kh\u1ea9u'} type="password" autoComplete="current-password" value={password} required onChange={(event) => setPassword(event.target.value)} />}
        <label className="remember-id"><input type="checkbox" checked={rememberId} onChange={(event) => setRememberId(event.target.checked)} /><span>Gi&#7919; &#273;&#259;ng nh&#7853;p</span></label>
        <button className="auth-signup-link" type="button" onClick={onRegister}>&#272;&#259;ng k&#253;</button>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <Button type="submit" disabled={submitting || (!passwordStep && !username.trim())}>{submitting ? '\u0110ang \u0111\u0103ng nh\u1eadp...' : passwordStep ? '\u0110\u0103ng nh\u1eadp' : 'Ti\u1ebfp'}</Button>
        {passwordStep && <button className="auth-signup-link" type="button" onClick={() => { setPasswordStep(false); setPassword(''); setError(''); }}>Quay l&#7841;i</button>}
      </form>
    </div>
  );
}

function CustomerRegisterPage({ onRegistered, onLogin }: { onRegistered: () => void; onLogin: () => void }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSubmitting(true);
    try { await flaskAuthApi.register(username, email, password, confirmPassword); onRegistered(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Đăng ký không thành công.'); }
    finally { setSubmitting(false); }
  };
  return (
    <div className="auth-embedded">
      <ScreenHeading eyebrow="LÀNH · TÀI KHOẢN" title="Tạo tài khoản" />
      <form className="panel-card account-form auth-card" onSubmit={submit}>
        <Input label="Tên đăng nhập" autoComplete="username" minLength={3} value={username} required onChange={(event) => setUsername(event.target.value)} />
        <Input label="Email" type="email" autoComplete="email" value={email} required onChange={(event) => setEmail(event.target.value)} />
        <Input label="Mật khẩu" type="password" autoComplete="new-password" minLength={6} value={password} required onChange={(event) => setPassword(event.target.value)} />
        <Input label="Nhập lại mật khẩu" type="password" autoComplete="new-password" minLength={6} value={confirmPassword} required onChange={(event) => setConfirmPassword(event.target.value)} />
        {error && <p className="inline-error" role="alert">{error}</p>}
        <Button type="submit" disabled={submitting}>{submitting ? '\u0110ang t\u1ea1o t\u00e0i kho\u1ea3n...' : 'T\u1ea1o t\u00e0i kho\u1ea3n'}</Button>
        <Button type="button" variant="quiet" onClick={onLogin}>Đã có tài khoản? Đăng nhập</Button>
      </form>
    </div>
  );
}

function FlaskOrderHistoryPage({ onLogin }: { onLogin: () => void }) {
  const [orders, setOrders] = useState<FlaskOrder[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    flaskAuthApi.orders().then(({ orders: result }) => { if (active) setOrders(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được đơn hàng.'); });
    return () => { active = false; };
  }, []);
  return (
    <main className="page-wrap">
      <ScreenHeading eyebrow="TÀI KHOẢN · LỊCH SỬ" title="Đơn hàng của bạn" description="Theo dõi trạng thái thanh toán và giao hàng." />
      {error && <section className="panel-card"><p className="inline-error" role="alert">{error}</p><Button onClick={onLogin}>Đăng nhập</Button></section>}
      {orders === null && !error && <LoadingState label="Đang tải lịch sử đơn hàng" />}
      {orders?.length === 0 && <EmptyState title="Bạn chưa có đơn hàng" message="Đơn hàng mới sẽ xuất hiện tại đây." />}
      {orders && orders.length > 0 && <div className="order-list">{orders.map((order) => (
        <article className="order-card" key={order.id}>
          <div className="order-card__top"><div><p className="eyebrow">MÃ ĐƠN</p><h2>#{order.id}</h2></div><Badge tone={order.status === 'completed' ? 'positive' : 'warning'}>{order.status}</Badge></div>
          <p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}</p>
          <div className="order-card__bottom"><span>{order.paymentMethod} · {order.paymentStatus}</span><strong>{money(order.total)}</strong></div>
          <p className="muted-note">{order.createdAt}</p>
        </article>
      ))}</div>}
    </main>
  );
}

function StoreFooter() {
  return (
    <footer className="store-footer">
      <section className="store-footer__contact" aria-labelledby="store-footer-contact">
        <h2 id="store-footer-contact">CONTACT US</h2>
        <address>
          <span>Hộ kinh doanh: Chưa cập nhật</span>
          <span>Mã số thuế: Chưa cập nhật</span>
          <span>HOTLINE: Chưa cập nhật</span>
          <span>EMAIL: Chưa cập nhật</span>
          <span>Giờ hoạt động: Chưa cập nhật</span>
        </address>
        <div className="store-footer__social">
          <h3>FOLLOW US</h3>
          <div className="store-footer__social-icons" aria-label="Instagram, Facebook và TikTok">
            <span aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.8" r=".8" className="store-footer__icon-dot" /></svg>
            </span>
            <span aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M13.5 21V12h3l.5-3h-3.5V7.2c0-.9.3-1.5 1.6-1.5h2V3.1c-.4-.1-1.4-.1-2.7-.1-2.7 0-4.5 1.6-4.5 4.7V9H7v3h2.9v9z" /></svg>
            </span>
            <span aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M15 3v11.2a4.2 4.2 0 1 1-3.5-4.1v3.2a1.2 1.2 0 1 0 .5 1V3h3zm0 0c.3 2.4 1.7 4 4 4.3v3.1a8 8 0 0 1-4-1.5" /></svg>
            </span>
          </div>
        </div>
      </section>
      <section className="store-footer__policies" aria-labelledby="store-footer-policies">
        <h2 id="store-footer-policies">POLICY US</h2>
        <ul>
          <li>Xem chính sách kiểm hàng</li>
          <li>Xem chính sách đổi trả</li>
          <li>Xem chính sách bảo hành</li>
          <li>Điều kiện giao dịch chung</li>
          <li>Chính sách vận chuyển</li>
          <li>Chính sách thanh toán</li>
          <li>Xem chính sách bảo mật</li>
        </ul>
      </section>
    </footer>
  );
}

const orbitCategories: OrbitCategory[] = ['Áo', 'Áo khoác', 'Quần'];

function CatalogOrbit({ products, onSelect }: { products: Product[]; onSelect: (id: string) => void }) {
  const [activeCategory, setActiveCategory] = useState<OrbitCategory>('Áo');
  const [activeIndex, setActiveIndex] = useState(0);
  const [orbitMetrics, setOrbitMetrics] = useState({ width: 0, height: 0, itemHeight: 0 });
  const [orbitStageHeight, setOrbitStageHeight] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const productsByCategory: Record<OrbitCategory, Product[]> = {
    'Áo': products.filter((product) => product.category === 'Áo'),
    'Áo khoác': products.filter((product) => product.category === 'Áo khoác'),
    'Quần': products.filter((product) => product.category === 'Quần' || product.category === 'Chân váy'),
  };
  const categoryProducts = productsByCategory[activeCategory];
  const currentIndex = categoryProducts.length ? activeIndex % categoryProducts.length : 0;
  const activeProduct = categoryProducts[currentIndex];

  useEffect(() => {
    setActiveIndex(0);
  }, [activeCategory]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const measure = () => {
      const item = stage.querySelector<HTMLElement>('.catalog-orbit__item');
      setOrbitMetrics({
        width: stage.clientWidth,
        height: stage.clientHeight,
        itemHeight: item ? Number.parseFloat(window.getComputedStyle(item).height) : 0,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    const item = stage.querySelector('.catalog-orbit__item');
    if (item) observer.observe(item);
    measure();
    return () => observer.disconnect();
  }, [categoryProducts.length]);

  useLayoutEffect(() => {
    if (!activeProduct || !orbitMetrics.height || !orbitMetrics.itemHeight) return;
    const caption = stageRef.current?.querySelector<HTMLElement>('.catalog-orbit__caption');
    if (!caption) return;

    const imageHeight = orbitMetrics.itemHeight * (orbitArtworkScales[activeProduct.id] ?? 1.15);
    const nextHeight = Math.ceil(
      31 + imageHeight * 0.36 + orbitMetrics.itemHeight / 2 + 5 + caption.offsetHeight + 38,
    );
    setOrbitStageHeight((currentHeight) => currentHeight === nextHeight ? currentHeight : nextHeight);
  }, [activeCategory, activeProduct?.id, currentIndex, orbitMetrics]);

  useEffect(() => {
    if (categoryProducts.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % categoryProducts.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [activeCategory, categoryProducts.length]);

  if (!activeProduct) return null;

  const moveTo = (index: number) => {
    setActiveIndex((index + categoryProducts.length) % categoryProducts.length);
  };

  return (
    <section className="catalog-orbit" aria-labelledby="catalog-orbit-title">
      <header className="catalog-orbit__heading">
        <h2 id="catalog-orbit-title">Khám phá sản phẩm</h2>
      </header>
      <div
        ref={stageRef}
        className="catalog-orbit__stage"
        style={orbitStageHeight ? { height: `${orbitStageHeight}px` } : undefined}
        role="region"
        aria-roledescription="carousel"
        aria-label={`Vòng xoay sản phẩm: ${activeCategory}`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') moveTo(currentIndex + 1);
          if (event.key === 'ArrowLeft') moveTo(currentIndex - 1);
        }}
      >
        {categoryProducts.map((product, index) => {
          const isActive = index === currentIndex;
          const angle = ((index - currentIndex + categoryProducts.length) % categoryProducts.length) * (Math.PI * 2 / categoryProducts.length);
          const depth = (Math.cos(angle) + 1) / 2;
          const scale = 0.62 + depth * 0.38;
          const orbitRadius = orbitMetrics.width
            ? orbitMetrics.width <= 300 ? 14 : orbitMetrics.width <= 340 ? 17 : orbitMetrics.width <= 640 ? 21 : 35
            : 35;
          const left = 50 + Math.sin(angle) * orbitRadius;
          const imageHeight = orbitMetrics.itemHeight * scale * (orbitArtworkScales[product.id] ?? 1.15);
          const top = orbitMetrics.height
            ? ((23 + imageHeight * 0.36 + Math.cos(angle) * 8) / orbitMetrics.height) * 100
            : 50 + Math.cos(angle) * 12;
          const opacity = 0.2 + depth * 0.8;
          const blur = (1 - depth) * 2.5;
          const positionClass = depth > 0.6 ? 'is-near' : 'is-far';
          return (
            <button
              key={product.id}
              type="button"
              className={`catalog-orbit__item ${positionClass}${isActive ? ' is-active' : ''}`}
              style={{
                left: `${left}%`,
                top: `${top}%`,
                zIndex: 10 + Math.round(depth * 20),
                opacity,
                filter: `blur(${blur}px)`,
                transform: `translate(-50%, -50%) scale(${scale})`,
              }}
              aria-pressed={index === currentIndex}
              aria-label={`${product.name}, ${money(product.price)}`}
              onClick={() => isActive ? onSelect(product.id) : moveTo(index)}
            >
              <span className="catalog-orbit__artwork">
                <ProductArtwork product={product} orbit />
              </span>
              {index === currentIndex && (
                <span className="catalog-orbit__caption" aria-hidden="true">
                  <strong>{product.name}</strong>
                  <span>{money(product.price)}</span>
                </span>
              )}
            </button>
          );
        })}
        <button className="catalog-orbit__arrow catalog-orbit__arrow--prev" type="button" aria-label="Sản phẩm trước" onClick={() => moveTo(currentIndex - 1)}>
          ‹
        </button>
        <button className="catalog-orbit__arrow catalog-orbit__arrow--next" type="button" aria-label="Sản phẩm tiếp theo" onClick={() => moveTo(currentIndex + 1)}>
          ›
        </button>
      </div>
      <nav className="catalog-orbit__categories" aria-label="Danh mục vòng xoay">
        {orbitCategories.map((category) => (
          <button
            key={category}
            type="button"
            className={`catalog-orbit__category${activeCategory === category ? ' is-active' : ''}`}
            aria-pressed={activeCategory === category}
            disabled={productsByCategory[category].length === 0}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </nav>
    </section>
  );
}

function CatalogPage({ gender, onSelect, notify, onLoginRequired }: { gender: ProductGender; onSelect: (id: string) => void; notify: (message: string) => void; onLoginRequired: () => void }) {
  const filtersRequest = useApiRequest(async () => {
    try {
      return { filters: await catalogApi.getCatalogFilters(), usingSampleData: false };
    } catch (reason) {
      if (!isCatalogApiNotFound(reason)) throw reason;
      return { filters: await api.getCatalogFilters(), usingSampleData: true };
    }
  }, []);
  const [queryInput, setQueryInput] = useState('');
  const [filters, setFilters] = useState({ query: '', category: '', size: '', color: '', priceMin: '', priceMax: '' });
  const [priceRange, setPriceRange] = useState({ min: 0, max: 500 });
  const [activePriceHandle, setActivePriceHandle] = useState<'min' | 'max' | null>(null);
  const priceScaleMax = Math.max(500, Math.ceil((filtersRequest.data?.filters.priceRange.max ?? 500000) / 1000));
  useEffect(() => setPriceRange({ min: 0, max: priceScaleMax }), [priceScaleMax]);
  const [sortOrder, setSortOrder] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const cartRequest = useApiRequest(() => flaskAuthApi.cart(), []);
  const productsRequest = useApiRequest(
    async () => {
      const requestFilters = {
        gender,
        query: filters.query,
        category: filters.category,
        size: filters.size,
        priceMin: filters.priceMin ? Number(filters.priceMin) : undefined,
        priceMax: filters.priceMax ? Number(filters.priceMax) : undefined,
      };
      try {
        return { products: await catalogApi.getProducts(requestFilters), usingSampleData: false };
      } catch (reason) {
        if (!isCatalogApiNotFound(reason)) throw reason;
        return { products: await api.getProducts(requestFilters), usingSampleData: true };
      }
    },
    [filters, gender],
  );

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    setFilters({
      query: queryInput,
      category: filters.category,
      size: String(formData.get('size') ?? ''),
      color: String(formData.get('color') ?? ''),
      priceMin: priceRange.min ? String(priceRange.min * 1000) : '',
      priceMax: priceRange.max < priceScaleMax ? String(priceRange.max * 1000) : '',
    });
  };

  const fetchedProducts = productsRequest.data?.products ?? [];
  const filteredProducts = fetchedProducts.filter((product) =>
    (!gender || product.gender === gender || product.gender === 'Unisex')
    && (!filters.color || product.variants.some((variant) => variant.color === filters.color || matchesBasicColor(variant.color, filters.color)))
  );
  const compareByPrice = (a: Product, b: Product) => {
    const priceDifference = sortOrder === 'price-desc' ? b.price - a.price : a.price - b.price;
    return priceDifference || a.name.localeCompare(b.name, 'vi');
  };
  const products = sortOrder === 'default'
    ? filteredProducts
    : [...filteredProducts].sort(compareByPrice);
  const cartItems = cartRequest.data?.items ?? [];
  const categoryOptions = [...new Set(filtersRequest.data?.filters.categories ?? [])].filter((category) => category !== 'Tất cả');
  const addProductToCart = async (product: Product) => {
    const variant = product.variants.find((item) => item.inStock);
    if (!variant) {
      notify(`${product.name} hiện đã hết hàng.`);
      return;
    }
    try {
      const cart = await flaskAuthApi.addCartItem(product.id);
      cartRequest.setData(cart);
      notify(`Đã thêm: ${product.name}`);
    } catch (reason) {
      if (reason instanceof FlaskApiError && reason.status === 401) { onLoginRequired(); return; }
      notify(reason instanceof Error ? reason.message : 'Không thể thêm sản phẩm vào giỏ hàng.');
    }
  };
  const orbitCategoryOrder: Record<string, number> = {
    'Áo': 0,
    'Áo khoác': 1,
    'Chân váy': 2,
    'Quần': 3,
  };
  const orbitProducts = [...products].sort((a, b) =>
    (orbitCategoryOrder[a.category] ?? 2) - (orbitCategoryOrder[b.category] ?? 2)
    || (sortOrder === 'default' ? 0 : compareByPrice(a, b))
  );
  const renderProducts = (items: Product[]) => items.map((product) => (
    <article className="product-card" key={product.id}>
      <div className="product-card__image">
        <button className="product-card__open" type="button" aria-label={`Xem ${product.name}`} onClick={() => onSelect(product.id)}>
          <ProductArtwork product={product} whiteBackground />
        </button>
        {product.tag && <span className="product-card__tag">{product.tag}</span>}
        <button
          className={`product-card__heart${favoriteIds.has(product.id) ? ' is-favorite' : ''}`}
          type="button"
          aria-label={favoriteIds.has(product.id) ? `Bỏ yêu thích ${product.name}` : `Yêu thích ${product.name}`}
          aria-pressed={favoriteIds.has(product.id)}
          onClick={() => setFavoriteIds((current) => {
            const next = new Set(current);
            if (next.has(product.id)) next.delete(product.id);
            else next.add(product.id);
            return next;
          })}
        >
          {favoriteIds.has(product.id) ? '♥' : '♡'}
        </button>
        <button className="product-card__quick-add" type="button" onClick={() => void addProductToCart(product)}>
          Thêm vào giỏ
        </button>
      </div>
      <div className="product-card__details">
        <div>
          <p className="product-card__category">{product.category}</p>
          <h3><button className="product-card__name" type="button" onClick={() => onSelect(product.id)}>{product.name}</button></h3>
        </div>
        <div className="product-card__price">
          <strong>{money(product.price)}</strong>
          {product.originalPrice && <del>{money(product.originalPrice)}</del>}
        </div>
      </div>
    </article>
  ));

  return (
    <main className="store-main store-main--catalog">
      <section className="editorial-hero">
        <div className="editorial-hero__copy">
          <p className="eyebrow">LÀNH · EVERYDAY WEAR</p>
          <h1 className="display-title">Stay out of<br /><em>the loop.</em></h1>
          <p>Discover your everyday essentials.<br />LÀNH — Mặc điều mình thấy lành.</p>
          <a className="button button--primary hero-cta" href="#catalog">Khám phá <span aria-hidden="true">↘</span></a>
        </div>
        <div className="editorial-hero__art" aria-hidden="true">
          <div className="hero-arch">
            <div className="hero-figure">
              <span className="hero-figure__head" />
              <span className="hero-figure__body" />
              <span className="hero-figure__legs" />
            </div>
          </div>
          <div className="hero-sticker">CHẤT LIỆU<br />MỀM MẠI</div>
          <span className="hero-index">01 — 04 / DAILY UNIFORM</span>
        </div>
      </section>

      <section id="catalog" className="catalog-section catalog-section--collections">
        <div className="catalog-intro">
          <div>
            <p className="eyebrow">SẢN PHẨM · LÀNH</p>
            <h2 className="section-title">Everyday essentials</h2>
          </div>
          <span className="catalog-count">{products.length} thiết kế</span>
        </div>
        <form className="filter-bar" onSubmit={submitFilters}>
          <label className="filter-search">
            <span className="sr-only">Tìm sản phẩm</span>
            <input value={queryInput} onChange={(event) => setQueryInput(event.target.value)} placeholder="Tìm tên sản phẩm…" />
            <button type="submit" aria-label="Tìm kiếm">⌕</button>
          </label>
          <Select name="size" label="Kích cỡ" options={[{ value: '', label: 'Chọn size' }, ...Array.from(new Set(filtersRequest.data?.filters.sizes ?? [])).map((item) => ({ value: item, label: item }))]} />
          <Select name="color" label="Màu sắc" options={[{ value: '', label: 'Chọn màu' }, ...basicColors.map((color) => ({ value: color, label: color }))]} />
          <details className="price-filter">
            <summary>Giá</summary>
            <div className="price-filter__panel">
              <div className="price-filter__values" aria-live="polite">
                <span>{(priceRange.min * 1000).toLocaleString('vi-VN')}đ</span>
                <span>{(priceRange.max * 1000).toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="price-range">
                <div className="price-range__track" />
                <div
                  className="price-range__selection"
                  style={{
                    left: `${(priceRange.min / priceScaleMax) * 100}%`,
                    width: `${((priceRange.max - priceRange.min) / priceScaleMax) * 100}%`,
                  }}
                />
                {activePriceHandle === 'min' && (
                  <output
                    className="price-range__value"
                    style={{ left: `${Math.min(90, Math.max(10, (priceRange.min / priceScaleMax) * 100))}%` }}
                    aria-hidden="true"
                  >
                    {(priceRange.min * 1000).toLocaleString('vi-VN')}đ
                  </output>
                )}
                {activePriceHandle === 'max' && (
                  <output
                    className="price-range__value"
                    style={{ left: `${Math.min(90, Math.max(10, (priceRange.max / priceScaleMax) * 100))}%` }}
                    aria-hidden="true"
                  >
                    {(priceRange.max * 1000).toLocaleString('vi-VN')}đ
                  </output>
                )}
                <input
                  type="range"
                  min="0"
                  max={priceScaleMax - 1}
                  step="1"
                  value={priceRange.min}
                  aria-label="Giá thấp nhất, nghìn đồng"
                  onPointerDown={() => setActivePriceHandle('min')}
                  onPointerUp={() => setActivePriceHandle(null)}
                  onPointerCancel={() => setActivePriceHandle(null)}
                  onFocus={() => setActivePriceHandle('min')}
                  onBlur={() => setActivePriceHandle(null)}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    setPriceRange((current) => ({ ...current, min: Math.min(value, current.max - 1) }));
                  }}
                />
                <input
                  type="range"
                  min="1"
                  max={priceScaleMax}
                  step="1"
                  value={priceRange.max}
                  aria-label="Giá cao nhất, nghìn đồng"
                  onPointerDown={() => setActivePriceHandle('max')}
                  onPointerUp={() => setActivePriceHandle(null)}
                  onPointerCancel={() => setActivePriceHandle(null)}
                  onFocus={() => setActivePriceHandle('max')}
                  onBlur={() => setActivePriceHandle(null)}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    setPriceRange((current) => ({ ...current, max: Math.max(value, current.min + 1) }));
                  }}
                />
              </div>
              <div className="price-filter__limits" aria-hidden="true">
                <span>0</span>
                <span>{(priceScaleMax * 1000).toLocaleString('vi-VN')}đ</span>
              </div>
            </div>
          </details>
          <details className="sort-filter">
            <summary>Thứ tự</summary>
            <div className="sort-filter__panel">
              <label className="sort-filter__label" htmlFor="catalog-sort-order">Sắp xếp theo giá</label>
              <select
                id="catalog-sort-order"
                className="sort-filter__select"
                value={sortOrder}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (value === 'default' || value === 'price-asc' || value === 'price-desc') setSortOrder(value);
                }}
              >
                <option value="default">Mặc định</option>
                <option value="price-asc">Giá thấp đến cao</option>
                <option value="price-desc">Giá cao đến thấp</option>
              </select>
            </div>
          </details>
          <Button type="submit" variant="secondary">Lọc</Button>
        </form>

        {(filtersRequest.data?.usingSampleData || productsRequest.data?.usingSampleData) && (
          <p className="sr-only" role="status">Máy chủ danh mục chưa sẵn sàng; đang hiển thị dữ liệu mẫu.</p>
        )}
        {productsRequest.loading && <LoadingState label="Đang tải bộ sưu tập" />}
        {productsRequest.error && <ErrorState message={productsRequest.error} onRetry={productsRequest.retry} />}
        {!productsRequest.loading && !productsRequest.error && products.length === 0 && (
          <EmptyState title="Chưa tìm thấy thiết kế phù hợp" message="Thử đổi bộ lọc hoặc xóa từ khóa tìm kiếm." />
        )}
        {!productsRequest.loading && !productsRequest.error && products.length > 0 && (
          <>
            {!gender && <CatalogOrbit products={orbitProducts} onSelect={onSelect} />}
            <section className="catalog-collection catalog-collection--new-in" aria-label="Sản phẩm trong giỏ hàng">
              <div className="catalog-new-in__panel">
                <h3 className="catalog-new-in__title">Sản phẩm của bạn</h3>
                <ul className="catalog-new-in__list">
                  {cartItems.map((item, index) => (
                    <li className="catalog-new-in__item" key={item.id}>
                      <div className="catalog-new-in__image" aria-hidden="true">
                        {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" />}
                      </div>
                      <span className="catalog-new-in__index">{index + 1}</span>
                      <div className="catalog-new-in__info">
                        <span className="catalog-new-in__category">ĐÃ THÊM VÀO GIỎ</span>
                        <strong>{item.productName}</strong>
                        <span>{money(item.unitPrice)} · SL {item.quantity}</span>
                      </div>
                      <button
                        type="button"
                        className="catalog-new-in__add"
                        aria-label={`Xem ${item.productName}`}
                        onClick={() => onSelect(item.productId)}
                      >
                        +
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="catalog-new-in__bundle">
                  <div>
                    <strong>Tiếp tục mua sắm</strong>
                    <span>Xem thêm sản phẩm từ bộ sưu tập</span>
                  </div>
                  <button type="button" onClick={() => document.getElementById('all-products')?.scrollIntoView({ behavior: 'smooth' })}>
                    Xem thêm <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
            </section>
            <section id="all-products" className="catalog-collection catalog-collection--all-products" aria-labelledby="all-products-title">
              <div className="catalog-collection__heading">
                <h2 id="all-products-title">TẤT CẢ SẢN PHẨM</h2>
                <span className="catalog-count">{products.length} thiết kế</span>
              </div>
              <nav className="catalog-category-chips" aria-label="Lọc sản phẩm theo danh mục">
                {['Tất cả', ...categoryOptions].map((category) => {
                  const selected = (filters.category || 'Tất cả') === category;
                  return (
                    <button
                      type="button"
                      key={category}
                      className={`catalog-category-chip${selected ? ' is-active' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setFilters((current) => ({ ...current, category: category === 'Tất cả' ? '' : category }))}
                    >
                      {category}
                    </button>
                  );
                })}
              </nav>
              <div className="product-grid">
                {renderProducts(products)}
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function ProductDetailPage({
  productId,
  onBack,
  onLoginRequired,
  onAdded,
  onBuyNow,
}: {
  productId: string;
  onBack: () => void;
  onLoginRequired: () => void;
  onAdded: () => void;
  onBuyNow: () => void;
}) {
  const productRequest = useApiRequest(() => catalogApi.getProduct(productId), [productId]);
  const [variantId, setVariantId] = useState('');
  const [mutationError, setMutationError] = useState('');
  const product = productRequest.data;
  const variant = product?.variants.find((item) => item.id === variantId) ?? product?.variants[0];
  const colorOptions = product ? [...new Set(product.variants.map((item) => item.color))] : [];
  const sizeOptions = product ? [...new Set(product.variants.map((item) => item.size))] : [];

  useEffect(() => {
    if (product) setVariantId(product.variants[0]?.id ?? '');
  }, [product?.id]);

  const addProduct = async (onSuccess: () => void) => {
    if (!product || !variant) return;
    setMutationError('');
    try {
      await flaskAuthApi.addCartItem(product.id);
      onSuccess();
    } catch (reason) {
      if (reason instanceof FlaskApiError && reason.status === 401) { onLoginRequired(); return; }
      setMutationError(reason instanceof Error ? reason.message : "Không thể thêm sản phẩm.");
    }
  };

  if (productRequest.loading) return <main className="page-wrap"><LoadingState label="Đang tải sản phẩm" /></main>;
  if (productRequest.error || !product) return <main className="page-wrap"><ErrorState message={productRequest.error || "Không tìm thấy sản phẩm."} onRetry={productRequest.retry} /></main>;

  return (
    <main className="product-detail-page">
      <div className="product-detail">
        <section className="product-detail__info">
          <button className="back-link product-detail__back" onClick={onBack}>← Quay lại cửa hàng</button>
          <p className="eyebrow">{product.category} · LÀNH</p>
          <h1 className="product-detail__title">{product.name}</h1>
          <div className="product-detail__price-row">
            <p className="product-detail__price">{money(product.price)}</p>
            {product.originalPrice && <del>{money(product.originalPrice)}</del>}
          </div>
          <div className="product-detail__options">
            <div className="product-detail__option">
              <span className="product-detail__option-label">COLOR</span>
              <div className="product-detail__choices" role="group" aria-label="Màu sắc">
                {colorOptions.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`product-detail__choice${variant?.color === color ? ' is-selected' : ''}`}
                    aria-pressed={variant?.color === color}
                    onClick={() => {
                      const nextVariant = product.variants.find((item) => item.color === color);
                      if (nextVariant) setVariantId(nextVariant.id);
                    }}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
            <div className="product-detail__option">
              <span className="product-detail__option-label">SIZE</span>
              <div className="product-detail__choices" role="group" aria-label="Kích cỡ">
                {sizeOptions.map((size) => {
                  const sizeVariant = product.variants.find((item) => item.color === variant?.color && item.size === size);
                  return (
                    <button
                      key={size}
                      type="button"
                      className={`product-detail__choice${variant?.size === size ? ' is-selected' : ''}`}
                      aria-pressed={variant?.size === size}
                      disabled={!sizeVariant}
                      onClick={() => sizeVariant && setVariantId(sizeVariant.id)}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {!variant?.inStock && <p className="product-detail__stock-note">Kích cỡ này hiện đã hết hàng.</p>}
          <div className="product-detail__actions">
            <button type="button" className="product-detail__buy-now" disabled={!variant?.inStock} onClick={() => addProduct(onBuyNow)}>BUY NOW</button>
            <button type="button" className="product-detail__add-to-bag" disabled={!variant?.inStock} onClick={() => addProduct(onAdded)}>ADD TO BAG</button>
          </div>
          {mutationError && <p className="inline-error" role="alert">{mutationError}</p>}
          <div className="product-detail__accordions">
            <details>
              <summary>Details and composition</summary>
              <p>{product.description}</p>
              <p>{product.material ?? 'Thông tin thành phần sẽ được cập nhật.'}</p>
              {product.care && <p>{product.care}</p>}
            </details>
            <details>
              <summary>Size information</summary>
              <p>Các kích cỡ hiện có: {sizeOptions.join(' · ') || 'Vui lòng liên hệ cửa hàng để được tư vấn.'}</p>
            </details>
            <details>
              <summary>Shipping and return</summary>
              <p>Thông tin giao hàng và đổi trả sẽ được xác nhận trong quá trình đặt hàng. Liên hệ cửa hàng nếu bạn cần hỗ trợ thêm.</p>
            </details>
            <details>
              <summary>Product information</summary>
              <p>Danh mục: {product.category}</p>
              {product.sku && <p>Mã sản phẩm: {product.sku}</p>}
            </details>
          </div>
        </section>
        <div className="product-detail__visual">
          <ProductArtwork product={product} large whiteBackground />
        </div>
      </div>
    </main>
  );
}

function CartPage({ onCheckout, onLoginRequired }: { onCheckout: () => void; onLoginRequired: () => void }) {
  const request = useApiRequest(() => flaskAuthApi.cart(), []);
  const [mutationError, setMutationError] = useState('');
  useEffect(() => {
    flaskAuthApi.me().catch((reason) => { if (reason instanceof FlaskApiError && reason.status === 401) onLoginRequired(); });
  }, []);
  const changeQuantity = async (id: string, quantity: number) => {
    setMutationError('');
    try {
      const result = await flaskAuthApi.updateCartQuantity(id, quantity);
      request.setData(result);
    } catch (reason) {
      if (reason instanceof FlaskApiError && reason.status === 401) { onLoginRequired(); return; }
      setMutationError(reason instanceof Error ? reason.message : "Không thể cập nhật giỏ hàng.");
    }
  };

  return (
    <main className="page-wrap narrow-wrap">
      <ScreenHeading eyebrow="BAG · 01" title="Giỏ hàng" description="Kiểm tra lựa chọn của bạn trước khi tiếp tục." />
      {request.loading && <LoadingState label="Đang tải giỏ hàng" />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && request.data?.items.length === 0 && <EmptyState title="Giỏ hàng đang trống" message="Khám phá bộ sưu tập để tìm món đồ bạn yêu thích." />}
      {!request.loading && request.data && request.data.items.length > 0 && <CartContents cart={request.data} onChangeQuantity={changeQuantity} onCheckout={onCheckout} mutationError={mutationError} />}
    </main>
  );
}

function CartContents({
  cart,
  onChangeQuantity,
  onCheckout,
  mutationError,
}: {
  cart: Cart;
  onChangeQuantity: (id: string, quantity: number) => void;
  onCheckout: () => void;
  mutationError: string;
}) {
  return (
    <div className="cart-layout">
      <div className="cart-lines">
        {cart.items.map((item) => (
          <article className="cart-line" key={item.id}>
            <div className="cart-line__swatch" aria-hidden="true" />
            <div className="cart-line__info">
              <h2>{item.productName}</h2>
              <p>{item.color} · {item.size} · SKU {item.sku}</p>
              <strong>{money(item.unitPrice)}</strong>
            </div>
            <div className="quantity-control" aria-label={`Số lượng ${item.productName}`}>
              <button aria-label="Giảm số lượng" onClick={() => onChangeQuantity(item.id, item.quantity - 1)}>−</button>
              <span>{item.quantity}</span>
              <button aria-label="Tăng số lượng" onClick={() => onChangeQuantity(item.id, item.quantity + 1)}>+</button>
            </div>
            <strong className="cart-line__total">{money(item.lineTotal)}</strong>
          </article>
        ))}
      </div>
      <aside className="summary-card">
        <p className="eyebrow">TÓM TẮT ĐƠN</p>
        <div className="summary-row"><span>Tạm tính</span><strong>{money(cart.subtotal)}</strong></div>
        <div className="summary-row"><span>Phí giao hàng</span><span>{cart.shippingFee === null ? "Chưa có dữ liệu" : money(cart.shippingFee)}</span></div>
        <div className="summary-total"><span>Tổng cộng</span><strong>{money(cart.total)}</strong></div>
        {mutationError && <p className="inline-error" role="alert">{mutationError}</p>}
        <Button className="button--wide" onClick={onCheckout}>Tiếp tục thanh toán</Button>
        <p className="muted-note">Giá và tổng tiền hiển thị theo phản hồi API.</p>
      </aside>
    </div>
  );
}

function CheckoutPage({
  confirmation,
  onPlaced,
  onContinue,
  onLoginRequired,
}: {
  confirmation: Order | null;
  onPlaced: (order: Order | null) => void;
  onContinue: () => void;
  onLoginRequired: () => void;
}) {
  const cartRequest = useApiRequest(() => flaskAuthApi.cart(), []);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    flaskAuthApi.me().catch((reason) => { if (reason instanceof FlaskApiError && reason.status === 401) onLoginRequired(); });
  }, []);

  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const formData = new FormData(event.currentTarget);
    try {
      const order = await flaskAuthApi.checkout({
        name: String(formData.get('name') ?? ''),
        phone: String(formData.get('phone') ?? ''),
        address: String(formData.get('address') ?? ''),
        paymentMethod,
      });
      onPlaced(order);
    } catch (reason) {
      if (reason instanceof FlaskApiError && reason.status === 401) { onLoginRequired(); return; }
      setError(reason instanceof Error ? reason.message : "Không thể tạo đơn hàng.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <main className="page-wrap narrow-wrap">
        <ReservationConfirmation order={confirmation} onContinue={onContinue} onClear={() => onPlaced(null)} />
      </main>
    );
  }
  if (cartRequest.loading) return <main className="page-wrap"><LoadingState label="Đang kiểm tra giỏ hàng" /></main>;
  if (cartRequest.error) return <main className="page-wrap"><ErrorState message={cartRequest.error} onRetry={cartRequest.retry} /></main>;
  if (!cartRequest.data?.items.length) return <main className="page-wrap narrow-wrap"><EmptyState title="Không có sản phẩm để thanh toán" message="Giỏ hàng đang trống hoặc đơn trước đã được tạo." /></main>;

  return (
    <main className="page-wrap narrow-wrap">
      <ScreenHeading eyebrow="CHECKOUT · 02" title="Thông tin giao hàng" description="Hoàn tất các bước để cửa hàng tạo đơn." />
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={submitOrder}>
          <Input name="name" label="Họ và tên" autoComplete="name" required />
          <Input name="phone" label="Số điện thoại" type="tel" autoComplete="tel" required />
          <Input name="address" label="Địa chỉ nhận hàng" autoComplete="street-address" required />
          <fieldset className="payment-options">
            <legend>Phương thức thanh toán</legend>
            <label className={paymentMethod === 'COD' ? 'payment-option is-selected' : 'payment-option'}>
              <input type="radio" name="payment" value="COD" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
              <span><strong>Thanh toán khi nhận hàng</strong><small>COD · trả tiền khi nhận đơn</small></span>
            </label>
            <label className={paymentMethod === 'ONLINE' ? 'payment-option is-selected' : 'payment-option'}>
              <input type="radio" name="payment" value="ONLINE" checked={paymentMethod === 'ONLINE'} onChange={() => setPaymentMethod('ONLINE')} />
              <span><strong>Chuyển khoản ngân hàng</strong><small>Chuyển khoản theo thông tin trên trang theo dõi đơn</small></span>
            </label>
          </fieldset>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <Button type="submit" className="button--wide" disabled={submitting}>{submitting ? "Đang tạo đơn…" : "Xác nhận đặt hàng"}</Button>
          <p className="muted-note">Thanh toán bằng tiền mặt khi nhận hàng hoặc chuyển khoản ngân hàng.</p>
        </form>
        <aside className="summary-card">
          <p className="eyebrow">TÓM TẮT ĐƠN</p>
          {cartRequest.data.items.map((item) => <div className="summary-row" key={item.id}><span>{item.productName} × {item.quantity}</span><strong>{money(item.lineTotal)}</strong></div>)}
          <div className="summary-total"><span>Tổng cộng</span><strong>{money(cartRequest.data.total)}</strong></div>
        </aside>
      </div>
    </main>
  );
}

function ReservationConfirmation({
  order,
  onContinue,
  onClear,
}: {
  order: Order;
  onContinue: () => void;
  onClear: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!order.expiresAt) return;
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [order.expiresAt]);

  const remaining = order.expiresAt
    ? Math.max(0, Math.ceil((new Date(order.expiresAt).getTime() - now) / 1000))
    : null;

  if (remaining === 0) {
    return (
      <section className="reservation-card reservation-card--expired">
        <span className="reservation-icon" aria-hidden="true">!</span>
        <p className="eyebrow">GIỮ HÀNG ĐÃ KẾT THÚC</p>
        <h1 className="display-title">Đã hết hạn<br />giữ hàng.</h1>
        <p>Thời gian giữ hàng theo API đã hết. Bạn có thể quay lại cửa hàng để kiểm tra tình trạng mới nhất.</p>
        <Button onClick={() => { onClear(); onContinue(); }}>Quay lại cửa hàng</Button>
      </section>
    );
  }

  return (
    <section className="reservation-card">
      <p className="eyebrow">ĐẶT HÀNG THÀNH CÔNG</p>
      <span className="reservation-check" aria-hidden="true">✓</span>
      <h1 className="display-title">Đơn hàng<br /><em>đang được giữ.</em></h1>
      <p>Mã đơn <strong>{order.code}</strong> · {order.paymentMethod === 'COD' ? "Thanh toán khi nhận hàng" : "Chuyển khoản ngân hàng"}</p>
      {order.expiresAt && (
        <div className="countdown-panel" role="timer" aria-live="polite">
          <span>Thời gian giữ hàng còn lại</span>
          <strong>{String(Math.floor((remaining ?? 0) / 60)).padStart(2, '0')}:{String((remaining ?? 0) % 60).padStart(2, '0')}</strong>
          <small>Hết hạn lúc {new Date(order.expiresAt).toLocaleTimeString('vi-VN')}</small>
        </div>
      )}
      <p className="muted-note">Mốc hết hạn được lấy từ API; bộ đếm chỉ hiển thị thời gian còn lại.</p>
      <Button variant="secondary" onClick={() => { onClear(); onContinue(); }}>Tiếp tục mua sắm</Button>
    </section>
  );
}

function OrderHistoryPage() {
  const ordersRequest = useApiRequest(() => api.getOrders(), []);
  const returnsRequest = useApiRequest(() => api.getReturnInfo(), []);
  return (
    <main className="page-wrap">
      <ScreenHeading eyebrow="TÀI KHOẢN · LỊCH SỬ" title="Đơn hàng của bạn" description="Theo dõi trạng thái do cửa hàng trả về." />
      {ordersRequest.loading && <LoadingState label="Đang tải lịch sử đơn hàng" />}
      {ordersRequest.error && <ErrorState message={ordersRequest.error} onRetry={ordersRequest.retry} />}
      {!ordersRequest.loading && ordersRequest.data?.length === 0 && <EmptyState title="Bạn chưa có đơn hàng" message="Đơn hàng mới sẽ xuất hiện tại đây." />}
      {!ordersRequest.loading && ordersRequest.data && ordersRequest.data.length > 0 && (
        <div className="order-list">
          {ordersRequest.data.map((order) => (
            <article className="order-card" key={order.id}>
              <div className="order-card__top">
                <div><p className="eyebrow">MÃ ĐƠN</p><h2>{order.code}</h2></div>
                <Badge tone={order.status === 'COMPLETED' ? 'positive' : 'warning'}>{order.status}</Badge>
              </div>
              <p>{order.placedAt} · {order.itemSummary}</p>
              <div className="order-card__bottom">
                <span>{order.paymentMethod} · {order.paymentStatus}</span>
                <strong>{money(order.total)}</strong>
              </div>
              {order.shippingStatus && <p className="muted-note">Vận chuyển: {order.shippingStatus}</p>}
              {!order.shippingStatus && <p className="muted-note">Chưa có dữ liệu đơn vị vận chuyển.</p>}
            </article>
          ))}
        </div>
      )}
      <div className="pending-policy">
        <span className="pending-policy__mark">i</span>
        <div>
          <strong>Đổi trả</strong>
          {returnsRequest.loading && <p>Đang kiểm tra thông tin từ cửa hàng…</p>}
          {returnsRequest.error && <p role="alert">{returnsRequest.error}</p>}
          {returnsRequest.data && <p>{returnsRequest.data.message}</p>}
        </div>
      </div>
    </main>
  );
}

const adminNavigation: Array<{ id: AdminPage; label: string; icon: string }> = [
  { id: 'overview', label: "Tổng quan", icon: "◫" },
  { id: 'products', label: 'Sản phẩm', icon: "◇" },
  { id: 'inventory', label: "Tồn kho", icon: "▦" },
  { id: 'orders', label: "Đơn hàng", icon: "↗" },
  { id: 'purchases', label: "Nhập hàng", icon: "⇣" },
  { id: 'reports', label: "Báo cáo", icon: "⌁" },
];

function AdminWorkspace({ page, setPage }: { page: AdminPage; setPage: (page: AdminPage) => void }) {
  const profileRequest = useApiRequest(() => api.getStaffProfile(), []);
  const visibleNavigation = adminNavigation.filter((item) => {
    if (profileRequest.data?.role === 'Warehouse Staff') return ['inventory', 'purchases'].includes(item.id);
    if (profileRequest.data?.role === 'Sales Staff') return ['overview', 'orders'].includes(item.id);
    return true;
  });

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__title"><span className="eyebrow">lành</span><strong>Vận hành cửa hàng</strong></div>
        <nav aria-label="Điều hướng quản trị">
          {visibleNavigation.map((item) => (
            <button className={page === item.id ? 'admin-nav is-active' : 'admin-nav'} aria-current={page === item.id ? 'page' : undefined} key={item.id} onClick={() => setPage(item.id)}>
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="admin-profile">
          <span className="avatar">MA</span>
          <span><strong>{profileRequest.data?.displayName ?? "Đang tải hồ sơ"}</strong><small>{profileRequest.data?.role ?? "Nhân viên"}</small></span>
        </div>
      </aside>
      <main className="admin-content">
        <div className="admin-content__top">
          <div>
            <p className="eyebrow">BẢNG ĐIỀU KHIỂN</p>
            <span>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</span>
          </div>
          <Badge tone="positive">Một cửa hàng · Một kho</Badge>
        </div>
        {page === 'overview' && <AdminOverview />}
        {page === 'products' && <AdminProducts />}
        {page === 'inventory' && <AdminInventory />}
        {page === 'orders' && <AdminOrders />}
        {page === 'purchases' && <AdminPurchases />}
        {page === 'reports' && <AdminReports />}
      </main>
    </div>
  );
}

function AdminOverview() {
  const request = useApiRequest(() => api.getAdminMetrics(), []);
  const metrics = request.data;
  return (
    <>
      <ScreenHeading eyebrow="TỔNG QUAN" title="Tổng quan cửa hàng" description="Tình hình cửa hàng được tổng hợp từ dữ liệu hệ thống." />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {metrics && <MetricsGrid metrics={metrics} />}
      {metrics && (
        <section className="admin-lower-grid">
          <div className="panel-card">
            <div className="panel-card__head"><div><p className="eyebrow">CẦN CHÚ Ý</p><h2 className="section-title">Tình trạng vận hành</h2></div><Badge tone="warning">Hôm nay</Badge></div>
            <div className="attention-row"><span className="attention-number">{metrics.activeReservations}</span><div><strong>Đơn đang giữ hàng</strong><small>Theo dữ liệu reservation từ API</small></div><span aria-hidden="true">↗</span></div>
            <div className="attention-row"><span className="attention-number">{metrics.lowStockCount}</span><div><strong>Sản phẩm sắp hết</strong><small>Xem tồn khả dụng trong mục Tồn kho</small></div><span aria-hidden="true">↗</span></div>
          </div>
          <div className="admin-note-card">
            <span className="eyebrow">NHẮC NHỞ</span>
            <h2>Con số luôn có nguồn.</h2>
            <p>Doanh thu, giá vốn và tồn kho ở đây do API trả về — giao diện không tự suy diễn nghiệp vụ.</p>
            <span className="admin-note-card__stamp">LÀNH / 26</span>
          </div>
        </section>
      )}
    </>
  );
}

function MetricsGrid({ metrics }: { metrics: AdminMetrics }) {
  const items = [
    { label: "Đơn hàng hôm nay", value: String(metrics.ordersToday), suffix: "đơn" },
    { label: 'Doanh thu thuần', value: money(metrics.netRevenue), suffix: "tháng này" },
    { label: "Giá vốn FIFO", value: money(metrics.cogs), suffix: "tháng này" },
    { label: "Lợi nhuận gộp", value: money(metrics.grossProfit), suffix: "tháng này" },
  ];
  return <div className="metrics-grid">{items.map((item) => <article className="metric-card" key={item.label}><span>{item.label}</span><strong>{item.value}</strong><small>{item.suffix}</small></article>)}</div>;
}

function AdminProducts() {
  const request = useApiRequest(() => api.getAdminProducts(), []);
  return (
    <>
      <ScreenHeading eyebrow="DANH MỤC" title="Sản phẩm" description="Danh sách và giá bán từ API sản phẩm." action={<Button variant="secondary" disabled>Thêm sản phẩm</Button>} />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && request.data?.length === 0 && <EmptyState title="Chưa có sản phẩm" message="Sản phẩm được tạo từ công cụ quản trị backend." />}
      {request.data && request.data.length > 0 && (
        <Table label="Danh sách sản phẩm">
          <thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Biến thể / SKU</th><th className="align-right">Giá bán</th></tr></thead>
          <tbody>{request.data.map((product) => <tr key={product.id}><td><strong>{product.name}</strong><small>{product.description}</small></td><td>{product.category}</td><td>{product.variants.map((variant: ProductVariant) => variant.sku).join(', ')}</td><td className="align-right">{money(product.price)}</td></tr>)}</tbody>
        </Table>
      )}
      <p className="muted-note">Chỉnh sửa sản phẩm chưa khả dụng vì API ghi chưa được công bố.</p>
    </>
  );
}

function AdminInventory() {
  const request = useApiRequest(() => api.getInventory(), []);
  return (
    <>
      <ScreenHeading eyebrow="KHO HÀNG · MỘT KHO" title="Tồn kho theo SKU" description="On hand, reserved và available được trả về từ API — không tự tính tại giao diện." />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && request.data?.length === 0 && <EmptyState title="Chưa có dữ liệu kho" message="Tồn kho sẽ hiển thị khi API trả về SKU." />}
      {request.data && request.data.length > 0 && <InventoryTable rows={request.data} />}
    </>
  );
}

function InventoryTable({ rows }: { rows: InventoryItem[] }) {
  return (
    <Table label="Tồn kho theo SKU">
      <thead><tr><th>Sản phẩm</th><th>SKU</th><th className="align-right">On hand</th><th className="align-right">Reserved</th><th className="align-right">Available</th><th>Trạng thái</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.sku}><td><strong>{row.productName}</strong><small>{row.variant}</small></td><td><code>{row.sku}</code></td><td className="align-right">{row.onHand}</td><td className="align-right">{row.reserved}</td><td className="align-right"><strong>{row.available}</strong></td><td><Badge tone={row.stockStatus === "Hết hàng" ? 'negative' : row.stockStatus === 'Sắp hết' ? 'warning' : 'positive'}>{row.stockStatus}</Badge></td></tr>)}</tbody>
    </Table>
  );
}

function AdminOrders() {
  const request = useApiRequest(() => api.getAdminOrders(), []);
  return (
    <>
      <ScreenHeading eyebrow="BÁN HÀNG · ONLINE & POS" title="Đơn hàng" description="Theo dõi trạng thái đơn và thanh toán độc lập." />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && request.data?.length === 0 && <EmptyState title="Chưa có đơn hàng" message="Đơn mới sẽ xuất hiện tại đây." />}
      {request.data && request.data.length > 0 && <Table label="Danh sách đơn hàng"><thead><tr><th>Mã đơn</th><th>Thời điểm</th><th>Thanh toán</th><th>Trạng thái đơn</th><th className="align-right">Tổng</th></tr></thead><tbody>{request.data.map((order) => <tr key={order.id}><td><strong>{order.code}</strong><small>{order.itemSummary}</small></td><td>{order.placedAt}</td><td>{order.paymentMethod}<small>{order.paymentStatus}</small></td><td><Badge tone={order.status === 'COMPLETED' ? 'positive' : 'warning'}>{order.status}</Badge></td><td className="align-right">{money(order.total)}</td></tr>)}</tbody></Table>}
    </>
  );
}

function AdminPurchases() {
  const request = useApiRequest(() => api.getPurchaseOrders(), []);
  return (
    <>
      <ScreenHeading eyebrow="NHÀ CUNG CẤP · GOODS RECEIPT" title="Nhập hàng" description="Theo dõi Purchase Order và trạng thái nhận hàng." action={<Button variant="secondary" disabled>Tạo phiếu nhập</Button>} />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && request.data?.length === 0 && <EmptyState title="Chưa có phiếu nhập" message="Dữ liệu sẽ xuất hiện khi API mua hàng sẵn sàng." />}
      {request.data && request.data.length > 0 && <Table label="Danh sách phiếu nhập"><thead><tr><th>Mã phiếu</th><th>Nhà cung cấp</th><th>Ngày nhận</th><th>Trạng thái</th><th className="align-right">Tổng tiền</th></tr></thead><tbody>{request.data.map((po: PurchaseOrder) => <tr key={po.code}><td><strong>{po.code}</strong></td><td>{po.supplier}</td><td>{po.receivedAt}</td><td><Badge tone={po.status === "Đã nhận đủ" ? 'positive' : 'warning'}>{po.status}</Badge></td><td className="align-right">{money(po.total)}</td></tr>)}</tbody></Table>}
    </>
  );
}

function AdminReports() {
  const request = useApiRequest(() => api.getBusinessReport(), []);
  const report = request.data;
  return (
    <>
      <ScreenHeading eyebrow={`TÀI CHÍNH · ${report?.periodLabel ?? "KỲ BÁO CÁO"}`} title="Doanh thu & lợi nhuận" description="Số liệu do API báo cáo trả về. Giá vốn được quản lý theo FIFO." />
      {request.loading && <LoadingState />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {report && <>
        <div className="report-period"><span>Kỳ báo cáo</span><strong>{report.periodLabel}</strong></div>
        <FinancialMetrics netRevenue={report.netRevenue} cogs={report.cogs} grossProfit={report.grossProfit} />
        <section className="panel-card report-chart">
          <div className="panel-card__head"><div><p className="eyebrow">SẢN PHẨM ĐÓNG GÓP</p><h2 className="section-title">Top thiết kế</h2></div><span className="muted-note">Doanh thu thuần · VND</span></div>
          {report.products.map((item) => <div className="bar-row" key={item.name}><div className="bar-row__label"><strong>{item.name}</strong><span>{item.units} sản phẩm · {money(item.netRevenue)}</span></div><div className="bar-track" aria-label={`${item.name}: ${item.sharePercent}%`}><span style={{ width: `${item.sharePercent}%` }} /></div></div>)}
        </section>
        <p className="muted-note">Không bao gồm chi phí vận hành chi tiết vì dữ liệu này đang chờ xác nhận.</p>
      </>}
    </>
  );
}

function FinancialMetrics({
  netRevenue,
  cogs,
  grossProfit,
}: {
  netRevenue: number;
  cogs: number;
  grossProfit: number;
}) {
  const items = [
    { label: 'Doanh thu thuần', value: netRevenue },
    { label: "Giá vốn FIFO", value: cogs },
    { label: "Lợi nhuận gộp", value: grossProfit },
  ];
  return <div className="metrics-grid metrics-grid--three">{items.map((item) => <article className="metric-card" key={item.label}><span>{item.label}</span><strong>{money(item.value)}</strong><small>Giá trị do API báo cáo trả về</small></article>)}</div>;
}

function PosWorkspace({ notify }: { notify: (message: string) => void }) {
  const request = useApiRequest(() => api.getPosSnapshot(), []);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PosProduct[] | null>(null);
  const [cashInput, setCashInput] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<PosReceipt | null>(null);
  const [closingCash, setClosingCash] = useState('');
  const [closeMessage, setCloseMessage] = useState('');

  const session: PosSession | null = request.data?.session ?? null;
  const cart: PosCart = request.data?.cart ?? { items: [], total: 0 };
  const searchProducts = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      setResults(await api.searchPosProducts(search));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tìm sản phẩm.");
    }
  };
  const openSession = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await api.openPosSession(Number(cashInput));
      request.retry();
      notify("Đã mở phiên bán hàng.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể mở phiên.");
    }
  };
  const addItem = async (product: PosProduct) => {
    setError('');
    try {
      await api.addPosItem(product);
      request.retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể thêm sản phẩm.");
    }
  };
  const finishSale = async () => {
    setError('');
    try {
      const result = await api.completePosSale();
      setReceipt(result.receipt);
      request.retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể hoàn tất thanh toán.");
    }
  };
  const finishSession = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      const result = await api.closePosSession(Number(closingCash));
      setCloseMessage(`Đã đóng phiên. Tiền cuối ca đã được gửi để đối soát: ${money(result.closingCash)}.`);
      request.retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể đóng phiên.");
    }
  };

  return (
    <main className="pos-shell">
      <div className="pos-heading">
        <div><p className="eyebrow">lành · BÁN TẠI QUẦY</p><h1 className="display-title">Bán hàng nhanh.</h1></div>
        {session?.status === 'OPEN' ? <Badge tone="positive">Phiên đang mở</Badge> : <Badge tone="neutral">Chưa mở phiên</Badge>}
      </div>
      {request.loading && <LoadingState label="Đang tải quầy POS" />}
      {request.error && <ErrorState message={request.error} onRetry={request.retry} />}
      {!request.loading && !request.error && session?.status !== 'OPEN' && (
        <section className="pos-open-card">
          <div><span className="eyebrow">BẮT ĐẦU CA</span><h2>Mở phiên bán hàng</h2><p>Nhập tiền đầu ca để bắt đầu thao tác tại quầy.</p></div>
          <form onSubmit={openSession} className="pos-open-form">
            <Input label="Tiền đầu ca (₫)" type="number" min={0} step={1} inputMode="numeric" value={cashInput} onChange={(event) => setCashInput(event.target.value)} required />
            <Button type="submit">Mở phiên</Button>
          </form>
        </section>
      )}
      {!request.loading && !request.error && session?.status === 'OPEN' && (
        <div className="pos-grid">
          <section className="pos-products">
            <form className="pos-search" onSubmit={searchProducts}>
              <Input label="Tìm theo tên hoặc SKU" placeholder="Ví dụ: Linen hoặc LN-WH-M" value={search} onChange={(event) => setSearch(event.target.value)} />
              <Button type="submit" variant="secondary">Tìm</Button>
            </form>
            <div className="pos-product-list">
              {(results ?? request.data?.products ?? []).map((product) => (
                <article className="pos-product" key={product.sku}>
                  <div className="pos-product__monogram">{product.name.slice(0, 1)}</div>
                  <div><strong>{product.name}</strong><small>{product.variant} · {product.sku}</small><small>{product.stockLabel}</small></div>
                  <div className="pos-product__action"><strong>{money(product.price)}</strong><Button variant="secondary" aria-label={`Thêm ${product.name}`} onClick={() => addItem(product)}>+</Button></div>
                </article>
              ))}
              {results?.length === 0 && <EmptyState title="Không có kết quả" message="Kiểm tra tên sản phẩm hoặc SKU." />}
            </div>
          </section>
          <aside className="pos-cart">
            <div className="pos-cart__head"><div><p className="eyebrow">ĐƠN TẠI QUẦY</p><h2>Giỏ nhanh</h2></div><span>{cart.items.length} dòng</span></div>
            {cart.items.length === 0 ? <EmptyState title="Chưa có sản phẩm" message="Tìm sản phẩm rồi nhấn dấu cộng để thêm vào đơn." /> : cart.items.map((item) => <div className="pos-cart-line" key={item.sku}><div><strong>{item.name}</strong><small>{item.variant} · SL {item.quantity}</small></div><strong>{money(item.lineTotal)}</strong></div>)}
            <div className="pos-cart-total"><span>Tổng đơn</span><strong>{money(cart.total)}</strong></div>
            {error && <p className="inline-error" role="alert">{error}</p>}
            <Button className="button--wide" disabled={cart.items.length === 0} onClick={finishSale}>Thanh toán CASH</Button>
            <form className="pos-close-form" onSubmit={finishSession}>
              <Input label="Tiền cuối ca (₫)" type="number" min={0} step={1} inputMode="numeric" value={closingCash} onChange={(event) => setClosingCash(event.target.value)} required />
              <Button type="submit" variant="quiet">Đóng phiên</Button>
            </form>
            {closeMessage && <p className="inline-success" role="status">{closeMessage}</p>}
          </aside>
        </div>
      )}
      <Modal open={Boolean(receipt)} title="Thanh toán hoàn tất" onClose={() => setReceipt(null)}>
        {receipt && <div className="receipt">
          <div className="receipt__mark">M.</div>
          <p className="eyebrow">HÓA ĐƠN POS · CASH</p>
          <h3>{receipt.code}</h3>
          <p>{receipt.paidAt}</p>
          <div className="summary-total"><span>Tổng đã thanh toán</span><strong>{money(receipt.total)}</strong></div>
          <Button className="button--wide" onClick={() => setReceipt(null)}>Đơn tiếp theo</Button>
        </div>}
      </Modal>
    </main>
  );
}

export default App;
