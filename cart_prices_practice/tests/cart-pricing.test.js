
const { formatPrice, pluralizeItems } = require('../src/formatter');
const { createCart, addItem, removeItem, countItems } = require('../src/cart');
const {
  getQuantityDiscount,
  getCategoryDiscount,
  getTotal,
  getSubtotal,
  getBulkDiscount,
} = require('../src/pricing');

describe('formatPrice', () => {
  test('форматирует число с копейками', () => {
    expect(formatPrice(1234.5)).toBe('1 234,50 ₽');
  });

  test('бросает ошибку для не-числа', () => {
    expect(() => formatPrice('100')).toThrow('Amount must be a number');
  });
});

describe('pluralizeItems', () => {
  test.each([
    [1, '1 товар'],
    [3, '3 товара'],
    [11, '11 товаров'],
  ])('правильно склоняет %i', (count, expected) => {
    expect(pluralizeItems(count)).toBe(expected);
  });
});

describe('cart', () => {
  const shoes = { id: 's1', title: 'Кроссовки', price: 2500, quantity: 1, category: 'clothing' };

  test('createCart возвращает пустой массив', () => {
    expect(createCart()).toEqual([]);
  });

  test('addItem добавляет новый товар и сохраняет поля', () => {
    const cart = addItem(createCart(), shoes);
    expect(cart).toHaveLength(1);
    expect(cart[0]).toEqual(shoes);
  });

  test('addItem увеличивает количество существующего товара', () => {
    const cart = addItem(addItem(createCart(), shoes), { ...shoes, quantity: 2 });
    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(3);
  });

  test('removeItem удаляет товар по id', () => {
    const second = { ...shoes, id: 's2', title: 'Ботинки' };
    const cart = removeItem([shoes, second], 's1');
    expect(cart).toHaveLength(1);
    expect(cart[0]).toEqual(second);
  });

  test('countItems считает общее количество единиц', () => {
    expect(countItems([
      { ...shoes, quantity: 2 },
      { ...shoes, id: 's2', quantity: 3 },
    ])).toBe(5);
  });
});

describe('discounts and total', () => {
  test.each([
    [1, 0],
    [2, 0],
    [3, 15],
    [4, 20],
    [5, 50],
    [9, 90],
    [10, 150],
  ])('скидка за количество для %i шт.', (quantity, expected) => {
    expect(getQuantityDiscount({ price: 100, quantity })).toBe(expected);
  });

  test('скидка по категории считает книги и электронику отдельно, порог по всей корзине', () => {
    const cart = [
      { id: 'b1', price: 2000, quantity: 1, category: 'books' },
      { id: 'e1', price: 1000, quantity: 10, category: 'electronics' },
    ];
    // subtotal = 12 000; книги: 5% от 2 000 = 100;
    // электроника: 7% от 10 000 = 700.
    expect(getSubtotal(cart)).toBe(12000);
    expect(getCategoryDiscount(cart)).toBeCloseTo(800, 2);
  });

  test('скидка 7% на электронику не действует при subtotal меньше 10 000', () => {
    const cart = [
      { id: 'b1', price: 1000, quantity: 1, category: 'books' },
      { id: 'e1', price: 1000, quantity: 8, category: 'electronics' },
    ];
    expect(getSubtotal(cart)).toBe(9000);
    expect(getCategoryDiscount(cart)).toBe(50);
  });

  test('getTotal не возвращает отрицательное значение', () => {
    // Проверка защитного ограничения Math.max(0, total) на некорректной
    // корзине с отрицательной стоимостью.
    expect(getTotal([{ id: 'bad', price: -100, quantity: 1, category: 'other' }])).toBe(0);
  });

  test('getTotal учитывает скидки за количество, категорию и объём', () => {
    const cart = [
      { id: 'b1', price: 2000, quantity: 1, category: 'books' },
      { id: 'e1', price: 1000, quantity: 10, category: 'electronics' },
    ];
    const subtotal = 12000;
    const quantityDiscount = 1500;
    const categoryDiscount = 800;
    const bulkDiscount = 360; // 3% при 11 единицах? фактически 11 => 3%.
    expect(getBulkDiscount(cart)).toBe(360);
    expect(getTotal(cart)).toBe(subtotal - quantityDiscount - categoryDiscount - bulkDiscount);
  });
});
