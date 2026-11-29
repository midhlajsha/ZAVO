import React, { useState } from 'react';
import { SeoHead } from '../components/SeoHead';

export const ContactPage: React.FC = () => {
  const [sent, setSent] = useState(false);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
      <SeoHead title="Contact Us | ZAVO" description="Reach the ZAVO Client Concierge." />
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Client Concierge</p>
        <h1 className="font-display text-4xl">Contact Us</h1>
        <p className="text-sm text-zavo-grey mt-2">
          Concierge Desk: concierge@zavo.in · Monday – Saturday, 10:00 AM – 7:00 PM IST
        </p>
      </div>

      {sent ? (
        <div className="bg-zavo-white border border-zavo-gold p-8 text-sm">
          Thank you for writing to ZAVO. Our concierge team will respond within 1 business day.
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="bg-zavo-white border border-zavo-grey-light p-8 space-y-4"
        >
          <input required placeholder="Full Name" className="input-luxury" />
          <input required type="email" placeholder="Email Address" className="input-luxury" />
          <input placeholder="Order Number (Optional)" className="input-luxury" />
          <textarea required rows={4} placeholder="How may we assist you?" className="input-luxury" />
          <button type="submit" className="btn-luxury-primary">
            Send Message
          </button>
        </form>
      )}
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
    <SeoHead title="About ZAVO | SHOP BEYOND ORDINARY." description="The story and philosophy of ZAVO." />
    <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Our Philosophy</p>
    <h1 className="font-display text-4xl sm:text-5xl">SHOP BEYOND ORDINARY.</h1>
    <p className="text-base text-zavo-grey leading-relaxed">
      ZAVO was founded with a singular intention: to bring architectural minimalism, enduring materials, and quiet luxury to everyday objects. Starting in India and designed for global expansion across Qatar, the UAE, and Saudi Arabia, every ZAVO release is curated for clarity, proportion, and permanence.
    </p>
  </div>
);

const PolicyLayout: React.FC<{ title: string; subtitle: string; sections: { heading: string; body: string }[] }> = ({
  title,
  subtitle,
  sections,
}) => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
    <SeoHead title={`${title} | ZAVO`} description={subtitle} />
    <div className="border-b border-zavo-grey-light pb-6">
      <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">ZAVO Legal & Care</p>
      <h1 className="font-display text-4xl">{title}</h1>
    </div>
    <div className="space-y-6">
      {sections.map((s) => (
        <div key={s.heading} className="space-y-2">
          <h2 className="font-display text-2xl">{s.heading}</h2>
          <p className="text-sm text-zavo-grey leading-relaxed">{s.body}</p>
        </div>
      ))}
    </div>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Privacy Policy"
    subtitle="How ZAVO collects, protects, and uses your information."
    sections={[
      {
        heading: 'Information We Collect',
        body: 'We collect only the information required to process your orders, maintain your account, and provide client support, including your name, email address, delivery address, and order history.',
      },
      {
        heading: 'Payment Security',
        body: 'ZAVO never stores credit card numbers, debit card numbers, or CVV codes. Online payments are processed securely through Razorpay using encrypted connections and server-side signature verification.',
      },
      {
        heading: 'Data Isolation',
        body: 'Your profile, saved addresses, wishlist, and orders are isolated to your authenticated account.',
      },
    ]}
  />
);

export const TermsPage: React.FC = () => (
  <PolicyLayout
    title="Terms & Conditions"
    subtitle="Terms governing the use of the ZAVO platform."
    sections={[
      {
        heading: 'Orders & Pricing',
        body: 'All prices are listed in INR unless otherwise specified. Order totals, applicable discounts, and inventory availability are verified server-side prior to order confirmation.',
      },
      {
        heading: 'Intellectual Property',
        body: 'All ZAVO trademarks, photography, typography, and digital assets remain the exclusive property of ZAVO.',
      },
    ]}
  />
);

export const ShippingPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Shipping Policy"
    subtitle="Delivery timelines and shipping fees across India."
    sections={[
      {
        heading: 'Domestic Dispatch (India)',
        body: 'Orders are dispatched within 1–2 business days from our fulfillment center. Complimentary express shipping applies to orders above ₹2,999; orders below this threshold carry a flat ₹199 shipping fee.',
      },
      {
        heading: 'Order Tracking',
        body: 'Once shipped, tracking details are visible directly in your ZAVO Order Tracking page.',
      },
    ]}
  />
);

export const ReturnPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Return & Refund Policy"
    subtitle="Returns, exchanges, and refund processing at ZAVO."
    sections={[
      {
        heading: '14-Day Return Window',
        body: 'Unused items in their original packaging with tags and seals intact may be returned within 14 days of delivery.',
      },
      {
        heading: 'Refund Processing',
        body: 'Approved refunds are credited to the original payment method within 5–7 business days following quality inspection.',
      },
    ]}
  />
);
