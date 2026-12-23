import { FormControl, FormGroup } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddressComponent } from './address.component';

describe('AddressComponent', () => {
  let component: AddressComponent;
  let fixture: ComponentFixture<AddressComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
      imports: [AddressComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AddressComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('prefix', 'test-address');
    fixture.componentRef.setInput('form', new FormGroup({
      street: new FormControl(''),
      externalNumber: new FormControl(''),
      internalNumber: new FormControl(''),
      neighborhood: new FormControl(''),
      postalCode: new FormControl(''),
      countryId: new FormControl(''),
      stateId: new FormControl(''),
      municipalityId: new FormControl(''),
      localityId: new FormControl(''),
    }));
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
