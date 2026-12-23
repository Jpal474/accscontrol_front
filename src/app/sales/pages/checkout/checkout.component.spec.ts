import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../auth/services/auth.service';
import { ProductsService } from '../../../products/services/products.service';
import { SelectedStoreService } from '../../../shared/services/selected-store.service';
import { SalesService } from '../../sales.service';
import { CheckoutComponent } from './checkout.component';

describe('CheckoutComponent', () => {
  it('filters accessory variations by multiple categories and the selected phone model', async () => {
    const product = {
      productId: 'base', productVariationId: 'accessory', productName: 'Mica de privacidad',
      sku: 'MICA-13', color: 'Negro', size: '6.1', isActive: true, trackSerialNumbers: false,
      existence: 3, price: 150, locations: [{ id: 'shelf', code: 'A1', description: '', existence: 3 }],
    };
    const products = jasmine.createSpy().and.callFake((_text, _page, _pageSize, compatibility) =>
      of({ data: compatibility ? [product] : [], meta: { total: compatibility ? 1 : 0, totalPages: 1 } }));
    const catalogs = {
      categories: jasmine.createSpy().and.returnValue(of([
        { id: 'privacy', name: 'Micas de privacidad', isActive: true },
        { id: 'cases', name: 'Fundas', isActive: true },
        { id: 'inactive', name: 'Inactiva', isActive: false },
      ])),
      compatibilityModels: jasmine.createSpy().and.returnValue(of({ data: [
        { id: 'iphone', name: 'iPhone 13', brand: { id: 'apple', name: 'Apple' } },
        { id: 'galaxy', name: 'Galaxy A55', brand: { id: 'samsung', name: 'Samsung' } },
      ] })),
    };
    const storeId = signal('store');
    TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasPermission: () => false } },
        { provide: SelectedStoreService, useValue: { selectedStoreId: storeId } },
        { provide: ProductsService, useValue: catalogs },
        { provide: SalesService, useValue: { products, paymentMethods: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const checkout = fixture.componentInstance;
    const host: HTMLElement = fixture.nativeElement;
    host.querySelectorAll<HTMLElement>('.pos-search-modes button')[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    const category = host.querySelector<HTMLElement>('app-catalog-select[labelledBy="pos-category-label"]')!;
    category.querySelector<HTMLElement>('.select-trigger')!.click();
    fixture.detectChanges();
    category.querySelector<HTMLElement>('.option-item')!.click();
    fixture.detectChanges();
    category.querySelector<HTMLElement>('.select-trigger')!.click();
    fixture.detectChanges();
    const categoryOptions = Array.from(category.querySelectorAll<HTMLElement>('.option-item'));
    categoryOptions.find(option => option.textContent?.trim() === 'Micas de privacidad')!.click();
    fixture.detectChanges();
    expect(checkout.selectedCategoryIds()).toEqual(['privacy']);
    categoryOptions.find(option => option.textContent?.trim() === 'Fundas')!.click();
    fixture.detectChanges();
    expect(checkout.selectedCategoryIds()).toEqual(['privacy', 'cases']);
    expect(catalogs.categories).toHaveBeenCalledTimes(1);

    checkout.chooseBrand('apple');
    expect(checkout.models().map(model => model.id)).toEqual(['iphone']);
    expect(checkout.canSearchAccessories()).toBeFalse();
    checkout.chooseModel('iphone');
    checkout.search();
    fixture.detectChanges();
    expect(products).toHaveBeenCalledWith('', 1, 20, { deviceModelId: 'iphone', categoryIds: ['privacy', 'cases'] });
    expect(host.querySelector('.compatibility-confirmed')?.textContent).toContain('Apple iPhone 13');

    checkout.search(2);
    expect(products).toHaveBeenCalledWith('', 2, 20, { deviceModelId: 'iphone', categoryIds: ['privacy', 'cases'] });
    checkout.add(product);
    checkout.chooseBrand('samsung');
    expect(checkout.selectedModelId()).toBe('');
    expect(checkout.results()).toEqual([]);
    expect(checkout.cart()[0].compatibleModels).toEqual(['Apple iPhone 13']);

    checkout.chooseModel('galaxy');
    checkout.removeCategory('privacy');
    checkout.search();
    expect(products).toHaveBeenCalledWith('', 1, 20, { deviceModelId: 'galaxy', categoryIds: ['cases'] });
    checkout.chooseSearchMode('standard');
    expect(products).toHaveBeenCalledWith('', 1, 20);
    expect(checkout.cart()[0].compatibleModels).toEqual(['Apple iPhone 13']);
    storeId.set('other-store');
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(checkout.cart()).toEqual([]);
    expect(checkout.selectedCategoryIds()).toEqual([]);
  });

  it('requires serials and a payment method before registering the sale', async () => {
    const create = jasmine.createSpy().and.returnValue(of({ data: { id: 'sale', folio: '123', total: '49.90' } }));
    const serialNumbers = jasmine.createSpy().and.returnValue(of({
      data: [{ id: 'SERIE-001', value: 'SERIE-001' }, { id: 'SERIE-002', value: 'SERIE-002' }],
    }));
    TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasPermission: () => false } },
        { provide: SelectedStoreService, useValue: { selectedStoreId: signal('store') } },
        { provide: ProductsService, useValue: {} },
        { provide: SalesService, useValue: {
          products: () => of({ data: [] }),
          paymentMethods: () => of([{ id: 'cash', name: 'Efectivo' }]),
          create, serialNumbers,
        } },
      ],
    });
    const fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    const checkout = fixture.componentInstance;
    checkout.add({
      productId: 'product', productVariationId: 'variant', productName: 'Teléfono',
      sku: 'TEL', color: '', isActive: true, trackSerialNumbers: true, existence: 2, price: '49.90',
    });
    checkout.complete();
    expect(create).not.toHaveBeenCalled();
    expect(checkout.lineErrors()[0]).toContain('número de serie');

    checkout.updateLine('variant', { quantity: 2 });
    fixture.detectChanges();
    await fixture.whenStable();

    const host: HTMLElement = fixture.nativeElement;
    host.querySelector<HTMLElement>('app-catalog-select .select-trigger')!.click();
    fixture.detectChanges();
    expect(serialNumbers).toHaveBeenCalledWith('variant', { page: 1, pageSize: 10, search: undefined });
    host.querySelector<HTMLElement>('app-catalog-select .option-item')!.click();
    fixture.detectChanges();
    expect(checkout.cart()[0].serialNumbers).toEqual(['SERIE-001']);

    host.querySelector<HTMLElement>('app-catalog-select .select-trigger')!.click();
    fixture.detectChanges();
    const options = host.querySelectorAll<HTMLElement>('app-catalog-select .option-item');
    expect(options[0].getAttribute('aria-disabled')).toBe('true');
    options[0].click();
    expect(checkout.cart()[0].serialNumbers).toEqual(['SERIE-001']);
    options[1].click();
    fixture.detectChanges();
    expect(checkout.cart()[0].serialNumbers).toEqual(['SERIE-001', 'SERIE-002']);

    checkout.removeSerial('variant', 'SERIE-002');
    expect(checkout.lineErrors()[0]).toContain('serie');
    checkout.updateLine('variant', { quantity: 1 });
    checkout.paymentMethodId = 'cash';
    checkout.complete();
    expect(create).toHaveBeenCalledOnceWith({
      paymentMethodId: 'cash', description: undefined,
      items: [{ productVariationId: 'variant', quantity: 1, serialNumbers: ['SERIE-001'] }],
    });
    expect(checkout.sale()?.folio).toBe('123');
  });
});
