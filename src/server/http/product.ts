import type { Product } from '../../shared/models'
import { escapeHTML, imageCaption, imagePath, groupPaths, groups, money, productCard } from '../../shared/links'
import { articlePaths } from '../../shared/articles'
export function productHTML(p: Product, all: Product[]) {
  const i = p.id,
    related = all.filter((q) => q.id !== i && q.group === p.group)
  const instructions = [
    '',
    'Cho một lượng nhỏ lên miếng rửa đã làm ướt, tạo bọt và rửa từng món. Tráng lại bằng nước sạch.',
    'Quét bụi, pha nước lau sàn theo tỷ lệ trên bao bì rồi lau từ trong ra ngoài.',
    'Phân loại quần áo theo màu. Chọn lượng nước giặt theo tải trọng và hướng dẫn trên bao bì. Chọn chương trình phù hợp với chất vải.',
    'Cho vào ngăn nước xả của máy hoặc hòa vào nước ở lần xả cuối khi giặt tay. Tránh đổ trực tiếp lên quần áo.',
    'Xịt cách da 15–20 cm lên cổ tay, sau tai và cổ. Không chà xát sau khi xịt để giữ trọn các tầng hương.',
    'Đọc kỹ hướng dẫn và cảnh báo trên nhãn sản phẩm trước khi dùng.',
    'Làm theo hướng dẫn trên nhãn nước lau kính.',
  ]
  const first = p.options?.[0]
  const sizes = p.options?.length
    ? '<fieldset class="sizes"><legend>Dung tích</legend>' +
      p.options
        .map(
          (o, k) =>
            `<label><input type="radio" name="size" value="${k}" ${k ? '' : 'checked'}>${escapeHTML(o.label)}</label>`,
        )
        .join('') +
      '</fieldset>'
    : ''
  const price = first ? first.price : p.price
  return `<div class="single"><button data-zoom="${i}" aria-label="Phóng to"><img fetchpriority="high" src="${escapeHTML(imagePath(p.large))}" alt="${escapeHTML(p.name)}">${imageCaption(p)}</button><div><a href="${groupPaths[p.group]}">${groups[p.group]}</a><h1>${escapeHTML(p.name)}</h1><b class="price">${money(price)}</b><p>${price ? (p.code ? 'Mã bảng giá ' + p.code : 'Giá niêm yết') : 'Liên hệ Sun Vina để nhận báo giá theo số lượng.'}</p>
 <p>Mã sản phẩm <span id="sku">${escapeHTML(first ? first.sku : p.sku)}</span>${p.net ? ' · Khối lượng tịnh ' + escapeHTML(p.net) : ''}</p>${sizes}
 <label>Số lượng <input id="qty" type="number" value="1" min="1" max="999" required></label>
 <div class="line"><button class="cta" id="put">Thêm vào giỏ</button><button class="cta" id="buy">Mua ngay</button></div>
 <details open><summary>Hướng dẫn sử dụng</summary>${instructions[p.group]}</details><details><summary>Bảo quản</summary>Đậy nắp sau khi dùng, để nơi thoáng mát, tránh ánh nắng trực tiếp và ngoài tầm với của trẻ em. Xem thành phần và hạn sử dụng trên nhãn.</details>
 <p><a href="/lien-he?review=1&item=${i}">Viết đánh giá</a> · <a href="${articlePaths[4]}">Mua hàng và thanh toán</a></p></div></div><h2>Sản phẩm liên quan</h2>${related.length ? '<div class="rail">' + related.map(productCard).join('') + '</div>' : ''}`
}
