import { TestBed } from '@angular/core/testing';
import { RESPONSE_INIT } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ProductPage } from './app/pages/product';
import { Home } from './app/pages/home';
import { isSameOriginRequest, listFromEnv, validateName, firstHeaderValue } from './proxy-config';

describe('proxy-config', () => {
  it('accepts an Origin that matches the public host, including the port', () => {
    expect(isSameOriginRequest('https://app.example.test', 'app.example.test')).toBe(true);
    expect(isSameOriginRequest('http://localhost:9106', 'localhost:9106')).toBe(true);
  });

  it('rejects cross-origin, missing, or malformed Origin values', () => {
    expect(isSameOriginRequest('https://evil.example', 'app.example.test')).toBe(false);
    expect(isSameOriginRequest('http://localhost:3106', 'localhost:9106')).toBe(false);
    expect(isSameOriginRequest(undefined, 'app.example.test')).toBe(false);
    expect(isSameOriginRequest('null', 'app.example.test')).toBe(false);
  });

  it('parses comma-separated environment lists', () => {
    expect(listFromEnv(' App.Example.Test , *.builderapps.dev ,')).toEqual(['app.example.test', '*.builderapps.dev']);
    expect(listFromEnv('')).toBeUndefined();
    expect(listFromEnv(' , ')).toBeUndefined();
  });

  it('uses the first forwarded header value', () => {
    expect(firstHeaderValue('public.example, internal.example')).toBe('public.example');
    expect(firstHeaderValue(undefined)).toBeUndefined();
  });

  it('accepts names from 1 to 40 characters', () => {
    expect(validateName('  Ada  ')).toBe('Ada');
    expect(validateName('x'.repeat(40))).toBe('x'.repeat(40));
    expect(validateName('x'.repeat(41))).toBeUndefined();
    expect(validateName('   ')).toBeUndefined();
  });
});

describe('ProductPage', () => {
  function render(slug: string) {
    const responseInit: ResponseInit = {};
    TestBed.configureTestingModule({
      imports: [ProductPage],
      providers: [
        provideRouter([]),
        { provide: RESPONSE_INIT, useValue: responseInit },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ slug }) } } },
      ],
    });
    const fixture = TestBed.createComponent(ProductPage);
    fixture.detectChanges();
    return { element: fixture.nativeElement as HTMLElement, responseInit };
  }

  it('renders a known product without changing the status', () => {
    const { element, responseInit } = render('widget-1');
    expect(element.querySelector('h1')?.textContent).toBe('Widget 1');
    expect(responseInit.status).toBeUndefined();
  });

  it('sets HTTP 404 for an unknown slug', () => {
    const { element, responseInit } = render('unknown');
    expect(element.querySelector('h1')?.textContent).toBe('Product not found');
    expect(responseInit.status).toBe(404);
  });
});

describe('Home', () => {
  it('states that Angular is running', () => {
    TestBed.configureTestingModule({ imports: [Home], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe('Angular is running');
  });
});
