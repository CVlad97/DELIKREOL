import { allowDemo } from '../../lib/supabase';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChefHat, Download, Eye, FileSpreadsheet, ImagePlus, Images, Loader2, Pencil, PlayCircle, Plus, Save, ShieldCheck, Sparkles, Star, Store, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';

type Vendor = {
  id: string;
  business_name: string | null;
  business_type: string | null;
  description: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  commune: string | null;
  address: string | null;
  specialty: string | null;
  story: string | null;
  hero_image: string | null;
  logo_url: string | null;
  gallery_images: string[] | null;
  status: string;
  is_public: boolean;
};

type Product = {
  id: string;
  vendor_id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  image_url: string | null;
  stock_quantity: number | null;
  is_available: boolean;
  status: string;
  is_public: boolean;
  is_signature: boolean;
  sides: string[] | null;
  menu_options: {
    appetizers?: string[];
    drinks?: string[];
    sauces?: string[];
    condiments?: string[];
    included_appetizer_count?: number;
    included_side_count?: number;
    included_drink_count?: number;
    included_sauce_count?: number;
    included_condiment_count?: number;
    instructions_enabled?: boolean;
  } | null;
};

const categories = ['Plat', 'Menu', 'Dessert', 'Boisson', 'Buffet', 'Brunch', 'Autre'];
const sideChoices = [
  'Riz blanc',
  'Riz créole',
  'Lentilles',
  'Haricots rouges',
  'Légumes pays',
  'Gratin de banane jaune',
  'Frites',
  'Crudités',
];
const drinkChoices = ['Eau', 'Jus local', 'Soda'];
const appetizerChoices = ['Accras', 'Salade créole', 'Crudités', 'Soupe du jour'];
const sauceChoices = [
  'Sauce chien',
  'Sauce créole',
  'Sauce piment à part',
  'Sauce barbecue',
  'Mayonnaise',
  'Ketchup',
  'Sans sauce',
];
const condimentChoices = ['Piment frais', 'Pickles', 'Citron vert', 'Cive', 'Sans condiment'];
const blankProduct = {
  name: '', description: '', category: 'Plat', price: '', stock: '', imageUrl: '', available: true, signature: false,
  appetizers: '', sides: '', drinks: '', sauces: '', condiments: '', includedAppetizerCount: '0', includedSideCount: '1', includedDrinkCount: '1', includedSauceCount: '1', includedCondimentCount: '0',
};
const partnerTutorialImage = `${import.meta.env.BASE_URL}tutorials/tuto-ajouter-plat-delikreol.jpg`;
const menuSuggestions = [
  { label: 'Créole classique', sides: ['Riz', 'Lentilles', 'Crudités'], drinks: ['Eau', 'Jus local'] },
  { label: 'Snack', sides: ['Frites', 'Crudités'], drinks: ['Eau', 'Soda'] },
];

function PartnerTutorial() {
  return (
    <figure className="mx-auto mt-6 max-w-3xl overflow-hidden rounded-[2rem] border border-primary/20 bg-white shadow-soft">
      <img
        src={partnerTutorialImage}
        alt="Tutoriel en quatre étapes pour se connecter à l’espace partenaire, ajouter un plat, compléter sa fiche et le publier"
        className="h-auto w-full"
        loading="lazy"
      />
      <figcaption className="p-4 text-center text-sm font-bold text-stone-600">
        Appuyez sur « + Ajouter un plat » dans votre studio partenaire.
      </figcaption>
    </figure>
  );
}

function slugify(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function parseDelimitedLine(line: string, separator: string) {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"' && quoted) { current += '"'; index += 1; continue; }
    if (char === '"') { quoted = !quoted; continue; }
    if (char === separator && !quoted) { cells.push(current.trim()); current = ''; continue; }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function parseCatalogCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) throw new Error('Le fichier ne contient aucun produit.');
  const headerLineIndex = lines.findIndex((line) => {
    const normalized = slugify(line);
    return normalized.includes('nom') && normalized.includes('prix');
  });
  if (headerLineIndex < 0) throw new Error('Les colonnes nom et prix sont obligatoires.');
  const headerLine = lines[headerLineIndex];
  const separator = (headerLine.match(/;/g) || []).length >= (headerLine.match(/,/g) || []).length ? ';' : ',';
  const headers = parseDelimitedLine(headerLine, separator).map((header) => slugify(header));
  const find = (...names: string[]) => names.map(slugify).map((name) => headers.indexOf(name)).find((index) => index >= 0) ?? -1;
  const columns = {
    name: find('nom', 'name', 'produit'), price: find('prix', 'price'), description: find('description'),
    category: find('categorie', 'category'), stock: find('stock', 'quantite', 'quantity'), image: find('image_url', 'image', 'photo', 'photo_url'),
    appetizers: find('entrees', 'appetizers'), sides: find('accompagnements', 'sides'), drinks: find('boissons', 'drinks'), sauces: find('sauces', 'sauce'), condiments: find('condiments', 'condiment'),
    includedAppetizers: find('entrees_incluses', 'included_appetizer_count'), includedSides: find('accompagnements_inclus', 'included_side_count'), includedDrinks: find('boissons_incluses', 'boissons_inclus', 'included_drink_count'), includedSauces: find('sauces_incluses', 'sauces_inclus', 'included_sauce_count'), includedCondiments: find('condiments_inclus', 'included_condiment_count'),
  };
  if (columns.name < 0 || columns.price < 0) throw new Error('Les colonnes nom et prix sont obligatoires.');
  return lines.slice(headerLineIndex + 1).map((line) => parseDelimitedLine(line, separator)).map((cells) => ({
    name: cells[columns.name] || '', price: cells[columns.price] || '', description: columns.description >= 0 ? cells[columns.description] || '' : '',
    category: columns.category >= 0 ? cells[columns.category] || 'Plat' : 'Plat', stock: columns.stock >= 0 ? cells[columns.stock] || '' : '',
    imageUrl: columns.image >= 0 ? cells[columns.image] || '' : '', appetizers: columns.appetizers >= 0 ? cells[columns.appetizers] || '' : '', sides: columns.sides >= 0 ? cells[columns.sides] || '' : '', drinks: columns.drinks >= 0 ? cells[columns.drinks] || '' : '', sauces: columns.sauces >= 0 ? cells[columns.sauces] || '' : '', condiments: columns.condiments >= 0 ? cells[columns.condiments] || '' : '',
    includedAppetizers: columns.includedAppetizers >= 0 ? cells[columns.includedAppetizers] || '0' : '0', includedSides: columns.includedSides >= 0 ? cells[columns.includedSides] || '1' : '1', includedDrinks: columns.includedDrinks >= 0 ? cells[columns.includedDrinks] || '1' : '1', includedSauces: columns.includedSauces >= 0 ? cells[columns.includedSauces] || '1' : '1', includedCondiments: columns.includedCondiments >= 0 ? cells[columns.includedCondiments] || '0' : '0',
  })).filter((row) => row.name && Number(row.price) > 0);
}

function splitCatalogOptions(value: string) {
  return value.split(/[;,]/).map((item) => item.trim()).filter(Boolean);
}

export default function PartnerCatalogPage() {
  const { user, loading: authLoading, refreshProfile } = useAuth();
  const { showError, showSuccess } = useToast();
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [importingCatalog, setImportingCatalog] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [profile, setProfile] = useState({
    business_name: '', business_type: 'traiteur', description: '', phone: '', whatsapp: '',
    email: '', commune: '', address: '', specialty: '', story: '', hero_image: '',
  });
  const [product, setProduct] = useState(blankProduct);
  const productFormRef = useRef<HTMLFormElement>(null);

  // Un vendeur déjà vérifié peut préparer un brouillon ; la vente directe exige
  // logo, portrait/vitrine, bio et image réelle du produit. Ne pas modifier
  // automatiquement les produits historiques ni le statut du vendeur.
  const hasCompletePublicProfile = Boolean(vendor?.logo_url?.trim() && vendor?.hero_image?.trim() && (vendor?.description?.trim() || vendor?.story?.trim()));
  const canPublishDirectly = vendor?.status === 'verified' && vendor.is_public && hasCompletePublicProfile;

  const toggleChoice = (field: 'appetizers' | 'sides' | 'drinks' | 'sauces' | 'condiments', choice: string) => {
    setProduct((current) => {
      const selected = current[field].split(',').map((item) => item.trim()).filter(Boolean);
      const next = selected.includes(choice)
        ? selected.filter((item) => item !== choice)
        : [...selected, choice];
      return { ...current, [field]: next.join(', ') };
    });
  };

  const applyMenuSuggestion = (suggestion: typeof menuSuggestions[number]) => {
    setProduct((current) => ({
      ...current,
      category: 'Menu',
      appetizers: '',
      sides: suggestion.sides.join(', '),
      drinks: suggestion.drinks.join(', '),
      includedSideCount: '1',
      includedDrinkCount: '1',
      sauces: 'Sauce chien, Sans sauce',
      includedSauceCount: '1',
      condiments: 'Piment frais, Sans condiment',
      includedCondimentCount: '1',
    }));
    productFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openProductForm = () => {
    setEditingId(null);
    setProduct(blankProduct);
    productFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const publishedCount = useMemo(() => products.filter((item) => item.is_public && item.status === 'verified').length, [products]);
  const availableCount = useMemo(() => products.filter((item) => item.is_available).length, [products]);
  const workspaceMedia = useMemo(() => Array.from(new Set([
    vendor?.logo_url,
    vendor?.hero_image,
    ...(vendor?.gallery_images || []),
    ...products.map((item) => item.image_url),
  ].filter((value): value is string => Boolean(value)))), [vendor, products]);

  const loadWorkspace = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data: vendorData, error: vendorError } = await supabase
        .from('vendors').select('id,business_name,business_type,description,phone,whatsapp,email,commune,address,specialty,story,hero_image,logo_url,gallery_images,status,is_public')
        .eq('user_id', user.id).maybeSingle();
      if (vendorError) throw vendorError;
      const currentVendor = vendorData as Vendor | null;
      setVendor(currentVendor);
      if (!currentVendor) {
        setProducts([]);
        return;
      }
      setProfile({
        business_name: currentVendor.business_name || '',
        business_type: currentVendor.business_type || 'traiteur',
        description: currentVendor.description || '',
        phone: currentVendor.phone || '',
        whatsapp: currentVendor.whatsapp || '',
        email: currentVendor.email || user.email || '',
        commune: currentVendor.commune || '',
        address: currentVendor.address || '',
        specialty: currentVendor.specialty || '',
        story: currentVendor.story || '',
        hero_image: currentVendor.hero_image || '',
      });
      const { data: productData, error: productError } = await supabase
        .from('products').select('id,vendor_id,name,description,category,price,image_url,stock_quantity,is_available,status,is_public,is_signature,sides,menu_options')
        .eq('vendor_id', currentVendor.id).order('created_at', { ascending: false });
      if (productError) throw productError;
      setProducts((productData || []) as Product[]);
    } catch (error) {
      console.error(error);
      showError('Impossible de charger votre espace partenaire.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (user) void loadWorkspace(); else setLoading(false); }, [user]);

  const claimAccess = async () => {
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc('claim_partner_access');
      if (error) throw error;
      if (!data?.claimed) {
        showError("Aucune fiche ne correspond à l’email confirmé de ce compte. Demandez à DELIKREOL d’ajouter votre email à votre fiche.");
        return;
      }
      await refreshProfile();
      await loadWorkspace();
      showSuccess(`Accès à ${data.business_name} activé.`);
    } catch (error) {
      console.error(error);
      showError('Activation impossible. Vérifiez que votre adresse email est confirmée.');
    } finally {
      setClaiming(false);
    }
  };

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!vendor || !profile.business_name.trim()) return;
    setSavingProfile(true);
    try {
      const payload = Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value.trim() || null]));
      const { error } = await supabase.from('vendors').update(payload).eq('id', vendor.id);
      if (error) throw error;
      await loadWorkspace();
      showSuccess('Profil enregistré et envoyé en contrôle.');
    } catch (error) {
      console.error(error);
      showError('Le profil n’a pas pu être enregistré.');
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      showError('Choisissez une image JPG, PNG ou WebP de 5 Mo maximum.');
      return;
    }
    setUploading(true);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('product-photos').upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('product-photos').getPublicUrl(path);
      setProduct((current) => ({ ...current, imageUrl: data.publicUrl }));
      showSuccess('Photo ajoutée.');
    } catch (error) {
      console.error(error);
      showError('La photo n’a pas pu être envoyée.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const uploadLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      showError('Le logo doit être une image JPG, PNG ou WebP de 5 Mo maximum. Les PDF ne sont pas acceptés.');
      return;
    }
    setUploadingLogo(true);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'png';
      const path = `${user.id}/logo-${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('product-photos').upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('product-photos').getPublicUrl(path);
      const { error: updateError } = await supabase.from('vendors').update({ logo_url: data.publicUrl }).eq('id', vendor?.id);
      if (updateError) throw updateError;
      await loadWorkspace();
      showSuccess('Logo enregistré et synchronisé avec votre vitrine.');
    } catch (error) {
      console.error(error);
      showError('Le logo n’a pas pu être envoyé.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const importCatalog = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !vendor) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      showError('Enregistrez le template Excel en CSV UTF-8 avant l’import.');
      return;
    }
    setImportingCatalog(true);
    try {
      const rows = parseCatalogCsv(await file.text());
      if (!rows.length) throw new Error('Aucune ligne valide trouvée. Vérifiez nom et prix.');
      const payloads = rows.map((row) => {
        const appetizers = splitCatalogOptions(row.appetizers);
        const sides = splitCatalogOptions(row.sides);
        const drinks = splitCatalogOptions(row.drinks);
        const sauces = splitCatalogOptions(row.sauces);
        const condiments = splitCatalogOptions(row.condiments);
        const isMenu = row.category === 'Menu';
        return {
          vendor_id: vendor.id, name: row.name.trim(), description: row.description.trim() || null, category: row.category,
          price: Number(row.price.replace(',', '.')), image_url: row.imageUrl.trim() || null,
          stock_quantity: row.stock ? Math.max(0, Number(row.stock.replace(',', '.'))) : 15, is_available: true,
          status: canPublishDirectly ? 'verified' : 'draft', is_public: canPublishDirectly, is_demo: false, sides,
          menu_options: isMenu ? {
            appetizers, sides, drinks, sauces, condiments,
            included_appetizer_count: Math.min(appetizers.length, Math.max(0, Number(row.includedAppetizers) || 0)),
            included_side_count: Math.min(sides.length, Math.max(0, Number(row.includedSides) || 0)),
            included_drink_count: Math.min(drinks.length, Math.max(0, Number(row.includedDrinks) || 0)),
            included_sauce_count: Math.min(sauces.length, Math.max(0, Number(row.includedSauces) || 0)),
            included_condiment_count: Math.min(condiments.length, Math.max(0, Number(row.includedCondiments) || 0)),
            instructions_enabled: true,
          } : null,
        };
      });
      const { error } = await supabase.from('products').insert(payloads);
      if (error) throw error;
      await loadWorkspace();
      showSuccess(`${payloads.length} produit${payloads.length > 1 ? 's' : ''} importé${payloads.length > 1 ? 's' : ''}.`);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Import impossible.');
    } finally {
      setImportingCatalog(false);
    }
  };

  const uploadProductPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !vendor || !user) return;
    const validFiles = files.filter((file) => ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (!validFiles.length) { showError('Sélectionnez des photos JPG, PNG, WebP ou AVIF de 5 Mo maximum.'); return; }
    setUploadingPhotos(true);
    try {
      const currentProducts = products;
      let updated = 0;
      for (const file of validFiles) {
        const productName = file.name.replace(/\.[^.]+$/, '');
        const item = currentProducts.find((candidate) => slugify(candidate.name) === slugify(productName));
        if (!item) continue;
        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('product-photos').upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('product-photos').getPublicUrl(path);
        const { error: updateError } = await supabase.from('products').update({ image_url: data.publicUrl }).eq('id', item.id).eq('vendor_id', vendor.id);
        if (updateError) throw updateError;
        updated += 1;
      }
      await loadWorkspace();
      showSuccess(updated ? `${updated} photo${updated > 1 ? 's' : ''} associée${updated > 1 ? 's' : ''}. Nommer les fichiers comme les produits.` : 'Aucune correspondance. Nommez chaque photo comme le produit correspondant.');
    } catch (error) {
      console.error(error);
      showError('Une ou plusieurs photos n’ont pas pu être envoyées.');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!vendor || !product.name.trim() || Number(product.price) <= 0) {
      showError('Indiquez au minimum un nom et un prix supérieur à zéro.');
      return;
    }
    if (!product.imageUrl.trim() || !product.description.trim()) {
      showError('Pour créer une vignette de vente, ajoutez une photo réelle et une description du plat.');
      return;
    }
    setSavingProduct(true);
    try {
      const sides = product.sides.split(',').map((side) => side.trim()).filter(Boolean);
      const appetizers = product.appetizers.split(',').map((item) => item.trim()).filter(Boolean);
      const drinks = product.drinks.split(',').map((drink) => drink.trim()).filter(Boolean);
      const sauces = product.sauces.split(',').map((sauce) => sauce.trim()).filter(Boolean);
      const condiments = product.condiments.split(',').map((item) => item.trim()).filter(Boolean);
      const isMenu = product.category === 'Menu';
      const payload = {
        vendor_id: vendor.id,
        name: product.name.trim(),
        description: product.description.trim() || null,
        category: product.category,
        price: Number(product.price),
        image_url: product.imageUrl.trim() || null,
        stock_quantity: product.stock ? Math.max(0, Number(product.stock)) : null,
        is_available: product.available,
        status: canPublishDirectly ? 'verified' : 'draft',
        is_public: canPublishDirectly,
        is_demo: false,
        is_signature: product.signature,
        sides,
        menu_options: isMenu ? {
          appetizers, sides,
          drinks,
          sauces,
          condiments,
          included_appetizer_count: Math.min(appetizers.length, Math.max(0, Number(product.includedAppetizerCount) || 0)),
          included_side_count: Math.min(sides.length, Math.max(0, Number(product.includedSideCount) || 0)),
          included_drink_count: Math.min(drinks.length, Math.max(0, Number(product.includedDrinkCount) || 0)),
          included_sauce_count: Math.min(sauces.length, Math.max(0, Number(product.includedSauceCount) || 0)),
          included_condiment_count: Math.min(condiments.length, Math.max(0, Number(product.includedCondimentCount) || 0)),
          instructions_enabled: true,
        } : null,
      };
      if (product.signature) {
        const { error: clearError } = await supabase
          .from('products')
          .update({ is_signature: false })
          .eq('vendor_id', vendor.id)
          .neq('id', editingId || '00000000-0000-0000-0000-000000000000');
        if (clearError) throw clearError;
      }
      const request = editingId
        ? supabase.from('products').update(payload).eq('id', editingId)
        : supabase.from('products').insert(payload);
      const { error } = await request;
      if (error) throw error;
      setProduct(blankProduct);
      setEditingId(null);
      await loadWorkspace();
      showSuccess(canPublishDirectly
        ? (editingId ? 'Plat modifié et publié sur le site.' : 'Plat ajouté et publié sur le site.')
        : (editingId ? 'Modification envoyée en validation.' : 'Produit créé et envoyé en validation.'));
    } catch (error) {
      console.error(error);
      showError('Le produit n’a pas pu être enregistré.');
    } finally {
      setSavingProduct(false);
    }
  };

  const editProduct = (item: Product) => {
    setEditingId(item.id);
    setProduct({
      name: item.name,
      description: item.description || '',
      category: item.category,
      price: String(item.price),
      stock: item.stock_quantity == null ? '' : String(item.stock_quantity),
      imageUrl: item.image_url || '',
      available: item.is_available,
      signature: item.is_signature,
      sides: (item.sides || []).join(', '),
      appetizers: (item.menu_options?.appetizers || []).join(', '),
      drinks: (item.menu_options?.drinks || []).join(', '),
      includedSideCount: String(item.menu_options?.included_side_count ?? 1),
      includedDrinkCount: String(item.menu_options?.included_drink_count ?? 1),
      sauces: (item.menu_options?.sauces || []).join(', '),
      includedSauceCount: String(item.menu_options?.included_sauce_count ?? 1),
      condiments: (item.menu_options?.condiments || []).join(', '),
      includedAppetizerCount: String(item.menu_options?.included_appetizer_count ?? 0),
      includedCondimentCount: String(item.menu_options?.included_condiment_count ?? 0),
    });
    window.scrollTo({ top: 650, behavior: 'smooth' });
  };

  const removeProduct = async (item: Product) => {
    if (!window.confirm(`Supprimer « ${item.name} » ?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', item.id);
    if (error) showError('Suppression impossible.');
    else { await loadWorkspace(); showSuccess('Produit supprimé.'); }
  };

  if (authLoading || loading) return <Layout><div className="flex min-h-[65vh] items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div></Layout>;

  if (!user) return (
    <Layout><main className="min-h-[70vh] bg-[#fff8ef] px-4 py-16"><section className="mx-auto max-w-xl rounded-[2rem] border border-primary/20 bg-white p-8 text-center shadow-soft">
      <Store className="mx-auto h-12 w-12 text-primary" /><h1 className="mt-4 text-3xl font-black">Votre espace traiteur</h1>
      <p className="mt-3 text-stone-600">Connectez-vous avec l’adresse email enregistrée sur votre fiche DELIKREOL.</p>
      <Link to="/connexion?next=/catalogue-partenaire" className="mt-6 inline-flex rounded-2xl bg-primary px-6 py-3 font-black text-white">Se connecter</Link>
    </section><PartnerTutorial /></main></Layout>
  );

  if (!vendor) return (
    <Layout><main className="min-h-[70vh] bg-[#fff8ef] px-4 py-16"><section className="mx-auto max-w-2xl overflow-hidden rounded-[2rem] border border-primary/20 bg-white shadow-soft">
      <div className="bg-gradient-to-br from-[#26150f] to-[#8d3d23] p-8 text-white"><ChefHat className="h-12 w-12" /><h1 className="mt-4 text-3xl font-black">Activez votre vitrine</h1><p className="mt-3 text-orange-50/85">Un clic suffit si l’email confirmé de votre compte correspond à celui de votre fiche partenaire.</p></div>
      <div className="p-8"><button onClick={claimAccess} disabled={claiming} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 font-black text-white disabled:opacity-60">{claiming ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />} Activer mon accès sécurisé</button>
      <p className="mt-4 text-center text-sm text-stone-500">Pas encore référencé ? <Link className="font-black text-primary" to="/inscription-traiteur">Créer ma fiche gratuitement</Link></p></div>
    </section><PartnerTutorial /></main></Layout>
  );

  return (
    <Layout><main className="min-h-screen bg-[#fff8ef] px-4 py-8 text-[#26150f]">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-[#26150f] via-[#5c2819] to-[#d86a35] p-7 text-white shadow-2xl sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-xs font-black uppercase tracking-[.25em] text-orange-200">Studio partenaire</p><h1 className="mt-3 text-4xl font-black sm:text-5xl">{vendor.business_name || 'Ma vitrine'}</h1><p className="mt-3 max-w-2xl text-orange-50/85">Mettez à jour votre présentation, vos plats et vos menus depuis votre téléphone.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={openProductForm} className="inline-flex items-center gap-2 rounded-full bg-[#f6c453] px-5 py-3 text-sm font-black text-[#26150f] shadow-lg"><Plus className="h-5 w-5" /> Ajouter un plat</button>{allowDemo && <Link to="/simulation-partenaires" className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-black"><PlayCircle className="h-4 w-4" /> Tutoriel interactif</Link>}<Link to="/partner-documents" className="rounded-full bg-white/15 px-4 py-2 text-sm font-black">Mes documents</Link>{vendor.is_public && <Link to={`/traiteur/${slugify(vendor.business_name || '')}`} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-black text-[#5c2819]"><Eye className="h-4 w-4" /> Voir ma vitrine</Link>}</div></div>
          <div className="mt-7 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-orange-100">Produits</p><p className="mt-1 text-2xl font-black">{products.length}</p></div><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-orange-100">Disponibles</p><p className="mt-1 text-2xl font-black">{availableCount}</p></div><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-orange-100">Publiés</p><p className="mt-1 text-2xl font-black">{publishedCount}</p></div></div>
        </section>

        <section className="rounded-[2rem] border border-[#f6c453]/60 bg-[#fff3c9] p-5 shadow-soft">
          <h2 className="font-black">Comment ajouter un plat ?</h2>
          <ol className="mt-2 grid gap-2 text-sm text-stone-700 sm:grid-cols-3"><li><strong>1.</strong> Appuyez sur « + Ajouter un plat ».</li><li><strong>2.</strong> Indiquez nom, prix, stock, accompagnements et photo.</li><li><strong>3.</strong> Enregistrez : {canPublishDirectly ? 'le plat apparaît immédiatement sur DELIKREOL.' : 'DELIKREOL contrôle le plat avant publication.'}</li></ol>
        </section>
        <section className="rounded-[2rem] border border-primary/20 bg-white p-6 shadow-soft">
          <div className="flex items-start gap-3"><FileSpreadsheet className="mt-1 h-6 w-6 text-primary" /><div><h2 className="text-xl font-black">Importer plusieurs produits et photos</h2><p className="text-sm text-stone-600">Téléchargez le modèle, complétez la feuille « Import produits », puis enregistrez cette feuille en CSV UTF-8. Les photos peuvent être sélectionnées en lot.</p></div></div>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`${import.meta.env.BASE_URL}templates/delikreol_template_import_traiteurs.xlsx?v=20260921`} download="DELIKREOL_Modele_Catalogue_Traiteur.xlsx" className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-[#fff8ef] px-4 py-3 text-sm font-black text-primary"><Download className="h-4 w-4" /> Télécharger le modèle Excel</a>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-black text-white"><Upload className="h-4 w-4" />{importingCatalog ? 'Import en cours…' : 'Importer le CSV'}<input type="file" accept=".csv,text/csv" onChange={importCatalog} disabled={importingCatalog} className="hidden" /></label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1f6a4a] px-4 py-3 text-sm font-black text-white"><Images className="h-4 w-4" />{uploadingPhotos ? 'Envoi des photos…' : 'Importer les photos'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={uploadProductPhotos} disabled={uploadingPhotos} className="hidden" /></label>
          </div>
          <p className="mt-3 text-xs text-stone-500">Pour l’association automatique, nommez chaque photo comme le produit : <strong>colombo-de-poulet.jpg</strong> pour « Colombo de poulet ». Les lignes importées par un traiteur restent soumises à validation si sa fiche n’est pas encore validée.</p>
        </section>
        <PartnerTutorial />

        <section className="rounded-[2rem] border border-primary/20 bg-white p-6 shadow-soft">
          <div className="flex items-start gap-3"><Sparkles className="mt-1 h-6 w-6 text-primary" /><div><h2 className="text-xl font-black">Propositions de menu</h2><p className="text-sm text-stone-600">Ces exemples préremplissent seulement le formulaire. Vérifiez chaque choix avec ce que vous cuisinez réellement avant d’enregistrer.</p></div></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {menuSuggestions.map((suggestion) => <button key={suggestion.label} type="button" onClick={() => applyMenuSuggestion(suggestion)} className="rounded-2xl border border-[#f6c453]/70 bg-[#fff8df] p-4 text-left transition hover:border-primary"><span className="font-black">{suggestion.label}</span><span className="mt-1 block text-xs text-stone-600">{suggestion.sides.join(', ')} · {suggestion.drinks.join(', ')}</span><span className="mt-2 block text-xs font-black text-primary">Utiliser comme brouillon</span></button>)}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={saveProfile} className="rounded-[2rem] border border-primary/20 bg-white p-6 shadow-soft">
            <div className="flex items-center gap-3"><Store className="h-6 w-6 text-primary" /><div><h2 className="text-xl font-black">Ma présentation</h2><p className="text-sm text-stone-500">Ce que vos futurs clients verront.</p></div></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2 text-sm font-bold">Nom commercial<input required value={profile.business_name} onChange={e=>setProfile({...profile,business_name:e.target.value})} className="mt-2 w-full rounded-xl border px-4 py-3" /></label>
              <label className="text-sm font-bold">Commune<input value={profile.commune} onChange={e=>setProfile({...profile,commune:e.target.value})} className="mt-2 w-full rounded-xl border px-4 py-3" /></label>
              <label className="text-sm font-bold">Spécialité<input value={profile.specialty} onChange={e=>setProfile({...profile,specialty:e.target.value})} className="mt-2 w-full rounded-xl border px-4 py-3" placeholder="Cuisine créole, brunch…" /></label>
              <label className="text-sm font-bold">Téléphone<input value={profile.phone} onChange={e=>setProfile({...profile,phone:e.target.value})} className="mt-2 w-full rounded-xl border px-4 py-3" /></label>
              <label className="text-sm font-bold">WhatsApp<input value={profile.whatsapp} onChange={e=>setProfile({...profile,whatsapp:e.target.value})} className="mt-2 w-full rounded-xl border px-4 py-3" /></label>
              <label className="sm:col-span-2 text-sm font-bold">Description<textarea value={profile.description} onChange={e=>setProfile({...profile,description:e.target.value})} rows={4} className="mt-2 w-full rounded-xl border px-4 py-3" placeholder="Votre savoir-faire, vos produits locaux, votre promesse…" /></label>
              <label className="sm:col-span-2 text-sm font-bold">Votre histoire<textarea value={profile.story} onChange={e=>setProfile({...profile,story:e.target.value})} rows={3} className="mt-2 w-full rounded-xl border px-4 py-3" /></label>
              {vendor.logo_url && <div className="sm:col-span-2 flex items-center gap-3 rounded-xl border bg-white p-3"><img src={vendor.logo_url} alt={`Logo ${vendor.business_name || 'traiteur'}`} className="h-16 w-16 rounded-xl object-contain" /><div><p className="text-sm font-black">Logo actuellement publié</p><p className="text-xs text-stone-500">La même image est utilisée sur la vitrine publique.</p></div></div>}
              {workspaceMedia.length > 0 && <div className="sm:col-span-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-black text-emerald-950">Photos récupérées de votre espace</p><p className="text-xs text-emerald-800">{workspaceMedia.length} média{workspaceMedia.length > 1 ? 's' : ''} encore enregistré{workspaceMedia.length > 1 ? 's' : ''}. Rien n’a été supprimé de votre fiche.</p></div><Images className="h-5 w-5 text-emerald-700" /></div><div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">{workspaceMedia.slice(0, 10).map((src) => <img key={src} src={src} alt="Média enregistré" loading="lazy" className="aspect-square w-full rounded-xl border bg-white object-cover" />)}</div></div>}
              <label className="sm:col-span-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-[#fff8ef] px-4 py-3 text-sm font-black text-primary"><ImagePlus className="h-4 w-4" />{uploadingLogo ? 'Envoi du logo…' : 'Ajouter ou remplacer mon logo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadLogo} disabled={uploadingLogo} className="hidden" /></label>
            </div>
            <button disabled={savingProfile} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#1f6a4a] px-5 py-3 font-black text-white disabled:opacity-60"><Save className="h-4 w-4" />{savingProfile ? 'Enregistrement…' : 'Enregistrer mon profil'}</button>
          </form>

          <form ref={productFormRef} onSubmit={saveProduct} className="scroll-mt-6 rounded-[2rem] border border-primary/20 bg-white p-6 shadow-soft">
            <div className="flex items-center gap-3"><Plus className="h-6 w-6 text-primary" /><div><h2 className="text-xl font-black">{editingId ? 'Modifier le plat' : 'Ajouter un plat ou un menu'}</h2><p className="text-sm text-stone-500">{canPublishDirectly ? 'Votre fiche est validée : l’enregistrement publie directement sur le site.' : 'Publication suspendue : logo officiel, photo de vitrine, bio et validation du partenaire sont obligatoires. Les nouveaux plats restent en brouillon.'}</p></div></div>
            <div className="mt-5 space-y-4">
              <input required placeholder="Nom du plat ou de l’offre" value={product.name} onChange={e=>setProduct({...product,name:e.target.value})} className="w-full rounded-xl border px-4 py-3" />
              <textarea placeholder="Description appétissante, accompagnements, portion…" value={product.description} onChange={e=>setProduct({...product,description:e.target.value})} rows={3} className="w-full rounded-xl border px-4 py-3" />
              <fieldset className="rounded-2xl border p-4">
                <legend className="px-2 text-sm font-black">Garnitures et accompagnements proposés</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {sideChoices.map((choice) => (
                    <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-[#fff8ef] px-4 py-3 text-sm font-bold">
                      <input type="checkbox" checked={product.sides.split(',').map(item=>item.trim()).includes(choice)} onChange={()=>toggleChoice('sides', choice)} className="h-5 w-5 accent-primary" />
                      {choice}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-3"><select value={product.category} onChange={e=>setProduct({...product,category:e.target.value})} className="rounded-xl border px-4 py-3">{categories.map(item=><option key={item}>{item}</option>)}</select><input required type="number" min="0.01" step="0.01" placeholder="Prix €" value={product.price} onChange={e=>setProduct({...product,price:e.target.value})} className="rounded-xl border px-4 py-3" /><input type="number" min="0" placeholder="Stock" value={product.stock} onChange={e=>setProduct({...product,stock:e.target.value})} className="rounded-xl border px-4 py-3" /></div>
              {product.category === 'Menu' && <div className="space-y-4 rounded-2xl border border-[#f6c453]/70 bg-[#fff8df] p-4">
                <div><h3 className="font-black">Composition du menu</h3><p className="text-xs text-stone-600">Le client verra les entrées, accompagnements, boissons, sauces et condiments compris dans le prix.</p></div>
                <fieldset>
                  <legend className="text-sm font-black">Entrées proposées</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {appetizerChoices.map((choice) => <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-bold"><input type="checkbox" checked={product.appetizers.split(',').map(item=>item.trim()).includes(choice)} onChange={()=>toggleChoice('appetizers', choice)} className="h-5 w-5 accent-primary" />{choice}</label>)}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-black">Boissons proposées</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {drinkChoices.map((choice) => (
                      <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-bold">
                        <input type="checkbox" checked={product.drinks.split(',').map(item=>item.trim()).includes(choice)} onChange={()=>toggleChoice('drinks', choice)} className="h-5 w-5 accent-primary" />
                        {choice}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-black">Sauces proposées</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {sauceChoices.map((choice) => (
                      <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-bold">
                        <input type="checkbox" checked={product.sauces.split(',').map(item=>item.trim()).includes(choice)} onChange={()=>toggleChoice('sauces', choice)} className="h-5 w-5 accent-primary" />
                        {choice}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-black">Condiments proposés</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {condimentChoices.map((choice) => <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-bold"><input type="checkbox" checked={product.condiments.split(',').map(item=>item.trim()).includes(choice)} onChange={()=>toggleChoice('condiments', choice)} className="h-5 w-5 accent-primary" />{choice}</label>)}
                  </div>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-bold">Entrées incluses<input type="number" min="0" max="10" value={product.includedAppetizerCount} onChange={e=>setProduct({...product,includedAppetizerCount:e.target.value})} className="mt-2 w-full rounded-xl border bg-white px-4 py-3" /></label>
                  <label className="text-sm font-bold">Accompagnements inclus<input type="number" min="0" max="10" value={product.includedSideCount} onChange={e=>setProduct({...product,includedSideCount:e.target.value})} className="mt-2 w-full rounded-xl border bg-white px-4 py-3" /></label>
                  <label className="text-sm font-bold">Boissons incluses<input type="number" min="0" max="10" value={product.includedDrinkCount} onChange={e=>setProduct({...product,includedDrinkCount:e.target.value})} className="mt-2 w-full rounded-xl border bg-white px-4 py-3" /></label>
                  <label className="text-sm font-bold">Sauces incluses<input type="number" min="0" max="10" value={product.includedSauceCount} onChange={e=>setProduct({...product,includedSauceCount:e.target.value})} className="mt-2 w-full rounded-xl border bg-white px-4 py-3" /></label>
                  <label className="text-sm font-bold">Condiments inclus<input type="number" min="0" max="10" value={product.includedCondimentCount} onChange={e=>setProduct({...product,includedCondimentCount:e.target.value})} className="mt-2 w-full rounded-xl border bg-white px-4 py-3" /></label>
                </div>
              </div>}
              <label className="flex items-center gap-3 rounded-xl bg-[#fff8ef] p-3 text-sm font-bold"><input type="checkbox" checked={product.available} onChange={e=>setProduct({...product,available:e.target.checked})} /> Disponible à la commande</label>
              <label className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-950"><input type="checkbox" checked={product.signature} onChange={e=>setProduct({...product,signature:e.target.checked})} className="h-5 w-5 accent-amber-500" /><Star className="h-5 w-5 fill-amber-400 text-amber-500" /> Mettre en avant comme produit signature (un seul par vitrine)</label>
              <div className="rounded-2xl border border-dashed border-primary/30 bg-[#fff8ef] p-4"><div className="flex flex-wrap items-center gap-3"><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-black text-primary shadow-sm"><ImagePlus className="h-4 w-4" />{uploading ? 'Envoi…' : 'Choisir une photo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} className="hidden" /></label>{product.imageUrl && <img src={product.imageUrl} alt="Aperçu" className="h-20 w-20 rounded-xl object-cover" />}</div></div>
              <div className="flex gap-2"><button disabled={savingProduct||uploading} className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 font-black text-white disabled:opacity-60"><Save className="h-4 w-4" />{savingProduct ? 'Enregistrement…' : editingId ? 'Enregistrer la modification' : canPublishDirectly ? 'Publier sur DELIKREOL' : 'Envoyer en validation'}</button>{editingId && <button type="button" onClick={()=>{setEditingId(null);setProduct(blankProduct);}} className="rounded-2xl border px-4 font-black">Annuler</button>}</div>
            </div>
          </form>
        </section>

        <section className="rounded-[2rem] border border-primary/20 bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><div><h2 className="text-xl font-black">Ma carte</h2><p className="text-sm text-stone-500">Un statut « en contrôle » apparaît après chaque modification.</p></div><CheckCircle2 className="h-7 w-7 text-[#1f6a4a]" /></div>
          {products.length===0 ? <div className="mt-6 rounded-2xl border border-dashed p-8 text-center text-stone-500">Ajoutez votre premier plat pour donner vie à votre vitrine.</div> :
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.map(item=><article key={item.id} className="relative overflow-hidden rounded-2xl border bg-[#fffdfa]">{item.is_signature && <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950 shadow"><Star className="h-3.5 w-3.5 fill-current" /> Produit signature</span>}{item.image_url ? <img src={item.image_url} alt={item.name} className="aspect-[4/3] w-full object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center bg-[#f7ecdb]"><ChefHat className="h-10 w-10 text-primary/50" /></div>}<div className="p-4"><div className="flex justify-between gap-3"><div><h3 className="font-black">{item.name}</h3><p className="text-xs text-stone-500">{item.category}</p></div><strong className="text-primary">{Number(item.price).toFixed(2)} €</strong></div><p className="mt-2 line-clamp-2 text-sm text-stone-600">{item.description || 'Description à compléter'}</p><div className="mt-3 flex flex-wrap gap-2 text-[11px] font-black"><span className={`rounded-full px-2 py-1 ${item.is_available?'bg-emerald-100 text-emerald-800':'bg-stone-100 text-stone-600'}`}>{item.is_available?'Disponible':'En pause'}</span><span className="rounded-full bg-orange-100 px-2 py-1 text-orange-800">{item.is_public&&item.status==='verified'?'Publié':'En contrôle'}</span></div><div className="mt-4 flex gap-2"><button onClick={()=>editProduct(item)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#f7ecdb] px-3 py-2 text-xs font-black"><Pencil className="h-3.5 w-3.5" /> Modifier</button><button onClick={()=>void removeProduct(item)} aria-label={`Supprimer ${item.name}`} className="rounded-xl bg-red-50 p-2 text-red-700"><Trash2 className="h-4 w-4" /></button></div></div></article>)}</div>}
        </section>
      </div>
    </main></Layout>
  );
}
