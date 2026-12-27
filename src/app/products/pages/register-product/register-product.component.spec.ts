import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, UrlTree, convertToParamMap } from '@angular/router';
import { EMPTY, of, throwError } from 'rxjs';
import { RegisterProductComponent } from './register-product.component';
import { ProductsService } from '../../services/products.service';
import { CatalogsService } from '../../../catalogs/services/catalogs.service';
import { AuthService } from '../../../auth/services/auth.service';
import { SelectedStoreService } from '../../../shared/services/selected-store.service';
import { ToastService } from '../../../shared/services/toast.service';
import { Product } from '../../interfaces/product.interface';

const product: Product = {
  id: 'product', name: 'Funda', description: 'Protectora', price: '100.00', purchasePrice: 60, isActive: true,
  categoryId: 'category', brandId: 'brand', image: '/uploads/products/old.png',
  variations: [{ id: 'variant', productId: 'product', sku: 'BLACK', color: 'Negro', isActive: true, price: null }],
};
const response = { success: true, timestamp: '', data: product };

describe('RegisterProductComponent', () => {
  let fixture: ComponentFixture<RegisterProductComponent>;
  let component: RegisterProductComponent;
  let service: jasmine.SpyObj<ProductsService>;
  let catalogs: jasmine.SpyObj<CatalogsService>;
  let store: SelectedStoreService;
  let router: jasmine.SpyObj<Router>;
  let canManage = true;

  async function create(id: string | null = null) {
    service = jasmine.createSpyObj('ProductsService', ['lookups', 'compatibilityEditor', 'get', 'create', 'update', 'addCompatibilities', 'removeCompatibilities', 'currency']);
    catalogs = jasmine.createSpyObj('CatalogsService', ['create']);
    service.compatibilityEditor.and.returnValue(of({ success: true, timestamp: '', data: [] }));
    service.currency.and.returnValue(of({ success: true, timestamp: '', data: { id: 'currency', code: 'EUR', description: 'Euro' } }));
    service.lookups.and.returnValue(of({ categories: [{ id: 'category', name: 'Fundas', isActive: true }], brands: [], models: [
      { id: 'model', model: 'Phone', brandId: 'brand', isActive: true },
      { id: 'other-model', model: 'Other Phone', brandId: 'other-brand', isActive: true },
    ] }));
    service.get.and.returnValue(of(response)); service.create.and.returnValue(of(response)); service.update.and.returnValue(of(response));
    service.addCompatibilities.and.returnValue(of({ success: true, timestamp: '', data: { createdCount: 1 } }));
    router = jasmine.createSpyObj('Router', ['navigate', 'createUrlTree', 'serializeUrl'], { events: EMPTY });
    router.createUrlTree.and.returnValue(new UrlTree()); router.serializeUrl.and.returnValue('/');
    router.navigate.and.resolveTo(true);
    await TestBed.configureTestingModule({ imports: [RegisterProductComponent], providers: [
      { provide: ProductsService, useValue: service },
      { provide: CatalogsService, useValue: catalogs },
      { provide: AuthService, useValue: { hasPermission: () => canManage } },
      { provide: ToastService, useValue: { show: jasmine.createSpy() } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}), queryParamMap: convertToParamMap({}) } } },
      { provide: Router, useValue: router },
    ] }).compileComponents();
    store = TestBed.inject(SelectedStoreService); store.setSelectedStore('store');
    fixture = TestBed.createComponent(RegisterProductComponent); component = fixture.componentInstance;
    TestBed.flushEffects();
    fixture.detectChanges();
  }

  it('shows the saved category in the catalog selector when editing', async () => {
    await create('product');
    await fixture.whenStable();
    fixture.detectChanges();
    const category = fixture.nativeElement.querySelector('app-catalog-select[formControlName="categoryId"]');
    expect(category.querySelector('.select-trigger').textContent).toContain('Fundas');
  });

  beforeEach(() => { canManage = true; });
  afterEach(() => { store?.setSelectedStore(null); });

  function completeForm() {
    component.form.patchValue({ name: 'Funda', description: '', price: '100.00', purchasePrice: '60', categoryId: 'category', brandId: 'brand' });
    component.variants.at(0).patchValue({ sku: 'BLACK', color: 'Negro' });
  }

  function chooseImage(file: File) {
    const input = fixture.nativeElement.querySelector('#product-image') as HTMLInputElement;
    const data = new DataTransfer(); data.items.add(file); input.files = data.files;
    input.dispatchEvent(new Event('change'));
  }

  it('keeps the existing image unless a replacement is selected', async () => {
    await create('product');
    expect(component.imagePreview()).toBe('/api/uploads/products/old.png');
    chooseImage(new File(['image'], 'new.png', { type: 'image/png' }));
    expect(component.imagePreview()?.startsWith('blob:')).toBeTrue();
    component.clearSelectedImage();
    expect(component.imagePreview()).toBe('/api/uploads/products/old.png');
    await component.save();
    expect(service.update).toHaveBeenCalledWith('product', jasmine.any(Object));
  });

  it('sends the image only with the base product', async () => {
    await create(); completeForm();
    const file = new File(['image'], 'new.webp', { type: 'image/webp' });
    chooseImage(file); await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ variations: [jasmine.objectContaining({ sku: 'BLACK' })] }), file);
  });

  it('adds a missing model to the selected brand without losing the product draft', async () => {
    await create();
    completeForm();
    component.form.controls.isCellphone.setValue(true);
    component.openCatalog('models', true);
    component.catalogForm.controls.name.setValue('Nuevo modelo');
    catalogs.create.and.returnValue(of({
      success: true, timestamp: '',
      data: { id: 'new-model', model: 'Nuevo modelo', brandId: 'brand', isActive: true },
    }));
    await component.createCatalogEntry();
    expect(catalogs.create).toHaveBeenCalledWith('models', { name: 'Nuevo modelo', brandId: 'brand', isActive: true });
    expect(component.form.controls.modelId.value).toBe('new-model');
    expect(component.form.controls.name.value).toBe('Funda');
    expect(component.variants.at(0).controls.sku.value).toBe('BLACK');
    expect(service.create).not.toHaveBeenCalled();
  });

  it('requires a model from the selected brand only when registering a cellphone', async () => {
    await create();
    completeForm();
    expect(fixture.nativeElement.querySelector('[formControlName="modelId"]')).toBeNull();
    component.form.controls.isCellphone.setValue(true);
    fixture.detectChanges();
    const selector = fixture.nativeElement.querySelector('app-catalog-select[formControlName="modelId"]') as HTMLElement;
    selector.querySelector<HTMLElement>('.select-trigger')?.click();
    fixture.detectChanges();
    expect(Array.from(selector.querySelectorAll('.option-item'), option => option.textContent?.trim())).toEqual(['Phone']);
    await component.save();
    expect(service.create).not.toHaveBeenCalled();
    component.form.controls.modelId.setValue('model');
    component.form.controls.brandId.setValue('other-brand');
    expect(component.form.controls.modelId.value).toBe('');
    component.form.controls.modelId.setValue('other-model');
    await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ isCellphone: true, modelId: 'other-model' }));
  });

  it('allows a cellphone model without requiring a product brand', async () => {
    await create(); completeForm();
    component.form.patchValue({ brandId: '', isCellphone: true, modelId: 'other-model' });
    expect(component.cellphoneModels.length).toBe(2);
    await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ brandId: '', modelId: 'other-model' }));
  });

  it('saves without a model after unchecking the cellphone option', async () => {
    await create();
    completeForm();
    const checkbox = fixture.nativeElement.querySelector('[formControlName="isCellphone"]') as HTMLInputElement;
    checkbox.click();
    fixture.detectChanges();
    expect(component.form.controls.modelId.hasError('required')).toBeTrue();

    checkbox.click();
    fixture.detectChanges();
    expect(component.form.controls.modelId.valid).toBeTrue();
    await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ isCellphone: false }));
    expect(service.create.calls.mostRecent().args[0].modelId).toBeUndefined();
  });

  it('rejects unsupported and oversized images', async () => {
    await create();
    chooseImage(new File(['text'], 'image.svg', { type: 'image/svg+xml' }));
    expect(component.imageError()).toContain('5 MB'); expect(component.imagePreview()).toBeNull();
    chooseImage(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }));
    expect(component.imageError()).toBeTruthy(); expect(component.imagePreview()).toBeNull();
  });

  it('requires a category and an explicit purchase price, including zero', async () => {
    await create(); completeForm();
    component.form.patchValue({ categoryId: '', purchasePrice: '' });
    await component.save();
    expect(component.error()).toContain('Selecciona una categoría.');
    expect(component.error()).toContain('Ingresa el precio de compra.');
    expect(service.create).not.toHaveBeenCalled();
    component.form.patchValue({ categoryId: 'category', purchasePrice: '0' });
    await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ purchasePrice: 0 }));
  });

  it('omits blank SKUs and keeps size and measurement independent', async () => {
    await create(); completeForm();
    component.form.controls.brandId.setValue('');
    component.variants.at(0).patchValue({ color: '', sku: '  ', size: ' 160 mm ', measurement: ' 71 mm ' });
    component.addVariant();
    await component.save();
    const payload = service.create.calls.mostRecent().args[0];
    expect(payload.brandId).toBe('');
    expect(payload.variations[0]).toEqual(jasmine.objectContaining({ color: '', size: '160 mm', measurement: '71 mm' }));
    expect(payload.variations.every(item => item.sku === undefined)).toBeTrue();
  });

  it('keeps one variant and rejects a form with no variants', async () => {
    await create(); component.removeVariant(0); expect(component.variants.length).toBe(1);
    completeForm(); component.variants.clear(); await component.save();
    expect(service.create).not.toHaveBeenCalled(); expect(component.error()).toBeTruthy();
  });
  it('configures per-unit tracking without assigning one serial to the whole variant', async () => {
    await create(); completeForm();
    expect(component.variants.at(0).get('serialNumber')).toBeNull();
    component.variants.at(0).controls.trackSerialNumbers.setValue(true);
    await component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ variations: [jasmine.objectContaining({ trackSerialNumbers: true })] }));
  });
  it('uses the store currency symbol in base and variation price labels', async () => {
    await create(); await fixture.whenStable(); fixture.detectChanges();
    expect(component.currencySymbol()).toBe('€');
    const labels = Array.from(fixture.nativeElement.querySelectorAll('label')) as HTMLLabelElement[];
    expect(labels.find(label => label.textContent?.includes('Precio base'))?.textContent).toContain('€ (EUR)');
    expect(labels.find(label => label.textContent?.includes('Precio de venta de la variante'))?.textContent).toContain('€ (EUR)');
  });

  it('formats prices without changing the form value', async () => {
    await create();
    component.form.controls.price.setValue('1299.5');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[formControlName="price"]') as HTMLInputElement;
    expect(input.value).toBe('€1,299.50');
    input.dispatchEvent(new Event('focus'));
    expect(input.value).toBe('1299.5');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('€1,299.50');
    expect(component.form.controls.price.value).toBe('1299.5');
  });

  it('links an accessory to the selected model without saving the phone draft', async () => {
    await create();
    completeForm();
    service.compatibilityEditor.and.returnValue(of({ success: true, timestamp: '', data: [
      { id: 'case-variant', productId: 'case', name: 'Funda', sku: 'CASE-BLACK', categoryId: 'cases', isActive: true, linked: false },
    ] }));
    component.form.patchValue({ isCellphone: true, modelId: 'model' });
    component.accessoryCategory.set('cases');
    expect(component.accessoryOptions().map(item => item.id)).toEqual(['case-variant']);
    await component.changeAccessory('case-variant', true);
    expect(service.addCompatibilities).toHaveBeenCalledWith('case-variant', ['model']);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('saves the entered variants together without a synthetic default', async () => {
    await create(); completeForm(); component.addVariant();
    component.variants.at(1).patchValue({ sku: 'RED', color: 'Rojo', price: '120.50' });
    await component.save();
    expect(service.create).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      productCategoryId: 'category', price: 100, variations: [
        jasmine.objectContaining({ sku: 'BLACK', color: 'Negro', price: null }),
        jasmine.objectContaining({ sku: 'RED', color: 'Rojo', price: 120.5 }),
      ],
    }));
    expect(router.navigate).toHaveBeenCalledWith(['/app/products-list']);
  });

  it('loads and updates existing variants with their IDs', async () => {
    await create('product');
    expect(component.form.controls.name.value).toBe('Funda');
    component.variants.at(0).patchValue({ color: 'Azul', isActive: false });
    await component.save();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).toHaveBeenCalledWith('product', jasmine.objectContaining({
      variations: [jasmine.objectContaining({ id: 'variant', color: 'Azul', isActive: false })],
    }));
  });

  it('blocks duplicate SKUs and users without manage_products', async () => {
    await create(); completeForm(); component.addVariant();
    component.variants.at(1).patchValue({ sku: 'black', color: 'Rojo' });
    await component.save(); expect(service.create).not.toHaveBeenCalled();
    component.removeVariant(1); canManage = false;
    await component.save(); expect(service.create).not.toHaveBeenCalled();
  });

  it('assigns and submits independent model selections with each variation in one request', async () => {
    await create(); completeForm(); component.addVariant();
    component.variants.at(1).patchValue({ sku: 'RED', color: 'Rojo', size: 'Large' });
    fixture.detectChanges();
    await fixture.whenStable();

    const pickers = fixture.nativeElement.querySelectorAll('.variant-compatibility app-catalog-select') as NodeListOf<HTMLElement>;
    pickers[0].querySelector<HTMLElement>('.select-trigger')!.click();
    fixture.detectChanges();
    pickers[0].querySelector<HTMLElement>('.option-item')!.click();
    fixture.detectChanges();
    pickers[1].querySelector<HTMLElement>('.select-trigger')!.click();
    fixture.detectChanges();
    pickers[1].querySelectorAll<HTMLElement>('.option-item')[1].click();
    fixture.detectChanges();

    expect(component.variants.at(0).controls.deviceModelIds.value).toEqual(['model']);
    expect(component.variants.at(1).controls.deviceModelIds.value).toEqual(['other-model']);
    component.removeModel(0, 'model');
    expect(component.variants.at(1).controls.deviceModelIds.value).toEqual(['other-model']);
    component.selectModel(0, 'model');

    await component.save();
    expect(service.create).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      variations: [
        jasmine.objectContaining({ sku: 'BLACK', deviceModelIds: ['model'] }),
        jasmine.objectContaining({ sku: 'RED', deviceModelIds: ['other-model'] }),
      ],
    }));
    expect(service.addCompatibilities).not.toHaveBeenCalled();
    expect(service.removeCompatibilities).not.toHaveBeenCalled();
  });

  it('retains variation compatibility selections when an atomic save fails', async () => {
    await create(); completeForm(); component.selectModel(0, 'model');
    service.create.and.returnValue(throwError(() => new Error('offline')));
    await component.save();
    expect(component.error()).toContain('No se pudo guardar');
    expect(component.variants.at(0).controls.deviceModelIds.value).toEqual(['model']);
    service.create.and.returnValue(of(response));
    await component.save();
    expect(service.create).toHaveBeenCalledTimes(2);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('does not save stale form data after changing stores', async () => {
    await create(); completeForm(); store.setSelectedStore('other-store');
    await component.save(); expect(service.create).not.toHaveBeenCalled();
  });
});
