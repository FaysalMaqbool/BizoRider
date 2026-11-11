import {
  extractOrdersList,
  normalizeUserData,
  isUnauthorizedResponse,
} from '@/utils/apiResponse';

describe('apiResponse utils', () => {
  it('normalizes user fields with alternate casing', () => {
    const user = normalizeUserData({
      token: 'abc123',
      riderCode: 'R-10',
      trueName: 'Ali',
      primaryPhone: '0500000000',
      isAdmin: false,
    });

    expect(user).toEqual({
      Token: 'abc123',
      RiderCode: 'R-10',
      TrueName: 'Ali',
      PrimaryPhone: '0500000000',
      IsAdmin: false,
    });
  });

  it('extracts orders from multiple response shapes', () => {
    const orders = [{InvoiceNumber: '1001'}];

    expect(extractOrdersList({Data: orders})[0]?.InvoiceNumber).toBe('1001');
    expect(extractOrdersList({data: orders})[0]?.InvoiceNumber).toBe('1001');
    expect(extractOrdersList({Data: {Items: orders}})[0]?.InvoiceNumber).toBe(
      '1001',
    );
  });

  it('detects unauthorized responses', () => {
    expect(isUnauthorizedResponse({message: 'Unauthorized'})).toBe(true);
    expect(isUnauthorizedResponse({message: 'ok'})).toBe(false);
  });
});
