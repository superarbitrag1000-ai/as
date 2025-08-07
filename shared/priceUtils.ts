// Общая функция форматирования цены - убирает .00 и нули
export const formatPrice = (price: number | string | null | undefined): string => {
  if (price === null || price === undefined || price === '' || price === 0) return '';
  const numPrice = typeof price === 'string' ? parseFloat(price.replace(/\s/g, '')) : price;
  if (isNaN(numPrice) || numPrice === 0) return '';
  
  // Убираем .00 для целых чисел
  return numPrice % 1 === 0 
    ? numPrice.toLocaleString('ru-RU', { maximumFractionDigits: 0 })
    : numPrice.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// Функция для очистки цены от пробелов для input полей
export const cleanPriceForInput = (price: number | string | null | undefined): string => {
  const formatted = formatPrice(price);
  return formatted.replace(/\s/g, ''); // Убираем пробелы для input
};

// Функция для валидации цены
export const validatePrice = (price: string): boolean => {
  return !price || /^[\d\s]*$/.test(price);
};