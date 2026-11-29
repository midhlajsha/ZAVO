import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('ZAVO Storefront', () => {
  it('renders ZAVO branding, tagline, and hero CTA', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getAllByText('ZAVO').length).toBeGreaterThan(0);
    expect(screen.getAllByText('SHOP BEYOND ORDINARY.').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /shop now/i })).toBeInTheDocument();
  });

  it('adds a product to cart and increments cart badge', () => {
    window.history.pushState({}, '', '/shop');
    render(<App />);
    const addButtons = screen.getAllByRole('button', { name: /^add$/i });
    expect(addButtons.length).toBeGreaterThan(0);
    fireEvent.click(addButtons[0]);
    expect(screen.getByLabelText('Shopping Cart')).toHaveTextContent('1');
  });

  it('redirects unauthenticated users from protected /account route to /login', async () => {
    window.history.pushState({}, '', '/account');
    render(<App />);
    expect(await screen.findByText('Client Sign In')).toBeInTheDocument();
  });
});
