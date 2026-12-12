import { slug } from './links'
export const articles: [string, number, string, string][] = [
  [
    'Chọn nước rửa chén theo thói quen của gia đình',
    4,
    'Nếu thích mùi trái cây sau khi rửa, bạn có thể thử hương chanh. Hương quế có sắc ấm hơn. Dòng không mùi dành cho người muốn giữ mùi tự nhiên của bát đĩa.',
    'Đặt chai nhỏ cạnh bồn rửa nếu không gian hẹp. Khi mua can lớn, giữ nhãn gốc để đối chiếu thông tin sản phẩm và cách dùng.',
  ],
  [
    'Lau sàn gọn hơn với ba bước',
    5,
    'Dọn đồ và hút bụi trước để cát, tóc và vụn thức ăn không bám vào cây lau. Chọn sản phẩm phù hợp với chất liệu sàn, pha theo hướng dẫn trên nhãn.',
    'Di chuyển từ góc xa nhất về phía cửa. Thay nước khi nước lau chuyển đục và để mặt sàn khô trước khi sắp xếp lại đồ đạc.',
  ],
  [
    'Phân biệt nước giặt và nước xả vải',
    6,
    'Nước giặt giúp làm sạch quần áo trong chu trình giặt chính. Nước xả vải được dùng ở lần xả cuối để làm mềm và lưu hương.',
    'Đọc ký hiệu trên ngăn chứa của máy giặt. Khi dùng dòng giặt xả kết hợp, kiểm tra hướng dẫn trên chai trước khi bổ sung nước xả riêng.',
  ],
  [
    'Chọn quà tặng theo mùi hương',
    12,
    'Với quà tặng cá nhân, hãy bắt đầu từ nhóm hương người nhận thường sử dụng. Bạn có thể xem từng mẫu nước hoa trong catalogue Sun Vina.',
    'Với đơn quà tặng doanh nghiệp, hãy gửi số lượng, ngày cần nhận, khu vực giao hàng và ngân sách dự kiến để được tư vấn.',
  ],
  [
    'Mua hàng và thanh toán',
    3,
    'Chọn sản phẩm, nhập số lượng rồi bấm Mua ngay hoặc thêm vào giỏ. Điền số điện thoại và gửi yêu cầu. Bạn có thể đặt nhiều dòng sản phẩm cùng lúc.',
    'Sun Vina sẽ liên hệ xác nhận giá cuối cùng, phí giao hàng và phương thức thanh toán. Website chỉ tiếp nhận yêu cầu và không thu tiền trực tuyến.',
  ],
  [
    'Bảo mật thông tin',
    3,
    'Sun Vina sử dụng họ tên, số điện thoại, email nếu có, nội dung yêu cầu và sản phẩm đã chọn để liên hệ và hỗ trợ bạn. Sun Vina lưu yêu cầu trên máy chủ cửa hàng và chuyển thông tin đến hệ thống quản lý khách hàng khi kết nối được thiết lập.',
    'Trình duyệt lưu mã sản phẩm và số lượng trong giỏ. Bạn có thể xóa từng sản phẩm hoặc xóa dữ liệu trang web. Liên hệ hotline để yêu cầu kiểm tra hay điều chỉnh thông tin đã gửi.',
  ],
  [
    'Giao hàng và đổi trả',
    3,
    'Khi gửi yêu cầu, vui lòng ghi khu vực giao hàng, thời gian mong muốn và số lượng. Nhân viên sẽ báo phí và lịch giao để bạn xác nhận.',
    'Nếu đơn hàng không đúng sản phẩm hoặc bao bì bị hư hỏng, hãy giữ thông tin đơn hàng, chụp ảnh hiện trạng và liên hệ Sun Vina để được kiểm tra, trao đổi phương án xử lý.',
  ],
]

export const articlePaths = articles.map(
  ([title], i) => (i < 4 ? '/tin-tuc/' : '/chinh-sach/') + slug(title),
)
