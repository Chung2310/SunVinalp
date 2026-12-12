# Docker và CI/CD cho Sun Vina

## Chạy trên máy phát triển

Dùng Docker Engine cho Linux containers và Docker Compose v2.24 trở lên. Tạo .env từ .env.example nếu chưa có. Đặt ADMIN_USERNAME và ADMIN_PASSWORD. Dùng JWT_SECRET ngẫu nhiên từ 32 byte. Khi thử bằng HTTP cục bộ, đặt COOKIE_SECURE=false.

~~~sh
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:4317/healthz
docker compose logs --tail=80 sunvina
docker compose down
~~~

Docker Compose tự nạp docker-compose.override.yml khi chạy như trên. Bản này tạo MongoDB riêng trong mạng Docker, dùng database sunvina, không mở cổng MongoDB và không sử dụng dữ liệu MongoDB trên máy. Không thêm -v khi dừng nếu muốn giữ dữ liệu. Chọn PORT trong .env. Docker mở cùng số cổng trên host và trong container. Ví dụ dưới đây dùng PORT=4317. Khi đổi cổng, cập nhật SITE_URL nếu địa chỉ công khai cũng thay đổi.

## Luồng GitHub Actions

Đặt toàn bộ dự án tại thư mục gốc của một repository GitHub riêng. Không đưa .env, data, node_modules hoặc thư mục làm việc vào Git. Bật GitHub Actions và cho phép GITHUB_TOKEN ghi package GHCR của repository. Nếu package đã có từ trước, cấp quyền truy cập package cho repository trong phần Manage Actions access.

| Sự kiện | Kết quả |
| --- | --- |
| Pull request vào develop hoặc production | Kiểm tra kiểu, test, ShellCheck, mô phỏng rollback, build image và chạy thử với MongoDB cô lập |
| Push develop | Đẩy image GHCR, triển khai staging tại /opt/sunvina/staging, PORT trong ENV_FILE |
| Push production | Đẩy image GHCR, triển khai production tại /opt/sunvina/production, PORT trong ENV_FILE_PROD |
| Chạy thủ công Sun Vina Docker image check | Build và thử container, không phát hành |

| Môi trường | Image trong Docker | Container | Dự án Compose |
| --- | --- | --- | --- |
| Staging | `ghcr.io/chung2310/sunvinalp:develop` | `sunvinalp-staging` | `sunvina-staging` |
| Production | `ghcr.io/chung2310/sunvinalp:production` | `sunvinalp-production` | `sunvina-production` |

CI đẩy tag nhánh và tag theo commit. VPS tải đúng digest đã kiểm thử, gắn tag nhánh trên máy chủ và đối chiếu ID image của container sau khi khởi động. Khi khôi phục, VPS gắn lại tag cho digest lưu trong `image.ref` của bản trước. Tên dự án Compose được giữ nguyên để dùng lại volume và làm bí danh DNS cho proxy cũ. Pull request chỉ chạy kiểm thử.

## Chuẩn bị VPS

Dùng máy Linux x86-64 có Docker Engine, Compose, OpenSSH, Bash, tar và flock. Người dùng SSH cần quyền chạy Docker và ghi vào thư mục của môi trường. Các lệnh sau chạy trên VPS với tài khoản triển khai và quyền sudo.

~~~sh
sudo install -d -m 700 -o "$(id -un)" -g "$(id -gn)" /opt/sunvina/staging /opt/sunvina/production
docker network inspect default_network >/dev/null 2>&1 || docker network create default_network
~~~

Trên VPS, pipeline chỉ sử dụng docker-compose.yml. MongoDB phải kết nối được từ mạng của container. Nếu dùng MongoDB trong Docker, tham gia cùng mạng và đặt MONGODB_URI theo tên DNS thực tế của dịch vụ. Nếu dùng MongoDB trên host Linux, có thể dùng host.docker.internal khi dịch vụ cho phép truy cập từ mạng Docker. localhost trong container là chính container. Tách database staging và production. Không trỏ vào database igen-erp.

Đặt PORT riêng cho từng môi trường nếu dùng chung VPS, ví dụ 4317 cho production và 4318 cho staging. Reverse proxy HTTPS trên host chuyển tới 127.0.0.1:<PORT> và giữ nguyên Host gốc. Nếu proxy chạy trong cùng mạng Docker, dùng sunvinalp-production:<PORT> hoặc sunvinalp-staging:<PORT> theo cấu hình mỗi môi trường. Bảo vệ endpoint công khai bằng giới hạn tần suất tại proxy. Ứng dụng cũng giới hạn gửi biểu mẫu theo IP kết nối nên các lượt đi qua một proxy có thể dùng chung hạn mức.

### Truy cập staging bằng IP

Khi triển khai staging, CI đặt `SUNVINA_BIND=0.0.0.0` cho Docker Compose, kể cả khi `ENV_FILE` cũ đặt địa chỉ loopback. Với `PORT=3016`, mở `http://<IP-VPS>:3016/` từ máy khác. Kiểm tra bằng `docker port sunvinalp-staging` trên VPS và thử đường dẫn `/healthz` từ bên ngoài. Giới hạn kết nối TCP đến cổng này cho các IP cần thử nghiệm nếu có thể. Dùng HTTPS để đăng nhập quản trị.

Production và máy phát triển mặc định dùng `127.0.0.1`. CI lưu địa chỉ mở cổng vào tệp `.env` riêng của mỗi bản staging trên VPS. Khi khôi phục phiên bản cũ, Docker dùng lại cấu hình của phiên bản đó.

## Secrets cần thiết

Cấu hình tại GitHub Settings → Secrets and variables → Actions hoặc từng Environment tương ứng. Tránh dùng khóa SSH hay tài khoản quản trị chung cho hai môi trường.

| Staging | Production | Nội dung |
| --- | --- | --- |
| SSH_HOST | SSH_HOST_PROD | Host hoặc IP của VPS |
| SSH_USER | SSH_USER_PROD | Tài khoản SSH |
| SSH_PORT | SSH_PORT_PROD | Cổng SSH, mặc định 22 |
| SSH_KEY | SSH_KEY_PROD | Khóa riêng dùng cho triển khai không tương tác |
| ENV_FILE | ENV_FILE_PROD | Nội dung đầy đủ theo .env.deploy.example |

GITHUB_TOKEN do GitHub cấp. Không cần tạo token GHCR riêng. Khi chưa có cache, SSH tin khóa máy chủ nhận được ở lần kết nối đầu tiên. GitHub Actions lưu khóa công khai theo nhánh sau khi triển khai thành công. Khi còn cache, SSH từ chối khóa khác. Nếu đổi VPS hoặc xoay khóa, xác minh khóa mới rồi xóa cache sunvina-host-v1-<nhánh> trong Actions → Caches. Nếu cache hết hạn, lần kết nối kế tiếp sẽ tin khóa đầu tiên trở lại.

Trong ENV_FILE và ENV_FILE_PROD, điền PORT, ADMIN_USERNAME, ADMIN_PASSWORD, JWT_SECRET và MONGODB_URI. SITE_URL bắt buộc trên production. Staging có thể để trống SITE_URL khi chưa gắn tên miền, lúc đó liên kết SEO tuyệt đối sẽ dùng localhost. Khai báo thông tin xác thực MongoDB khi cần. Đặt COOKIE_SECURE=true cho HTTPS. Dùng dấu nháy đơn trong tệp Compose nếu giá trị chứa ký tự $ hoặc #. Có thể để trống các biến ERP khi chưa tích hợp. Không dùng tài khoản ERP production ở staging.

Thêm `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET` vào nội dung `ENV_FILE` cho staging và `ENV_FILE_PROD` cho production để bật tải ảnh sản phẩm và tin tức. Compose đọc các biến này khi tạo container. Không đưa khóa vào image hoặc mã trình duyệt. Giữ volume cũ để đọc các ảnh đã tải lên trước khi dùng Cloudinary.

## Kiểm tra và khôi phục

Mỗi đợt triển khai nằm trong releases/<run>-<attempt> của môi trường. Script kiểm tra cấu hình và kết nối MongoDB trước khi thay ứng dụng. Healthcheck gọi /healthz để kiểm tra HTTP và MongoDB. Nếu bản mới không healthy, script thử chạy lại image, compose và .env của lần thành công gần nhất rồi báo lỗi workflow. Khi triển khai lần đầu chưa có bản để khôi phục.

current trỏ tới bản thành công, previous trỏ tới bản trước đó. Mỗi bản có .env riêng chỉ người triển khai đọc được. Giữ kín thư mục releases và dọn các bản cũ theo quy trình lưu trữ của máy chủ. Để quay lại một phiên bản mã nguồn đã xác định, revert commit trên nhánh tương ứng và chạy pipeline. Việc khôi phục container không khôi phục dữ liệu đã ghi vào MongoDB.

~~~sh
docker ps --filter name=sunvinalp
docker logs --tail=80 sunvinalp-production
curl -fsS http://127.0.0.1:4317/healthz
~~~

Hai môi trường dùng volume sunvina-staging_app_data và sunvina-production_app_data riêng cho ảnh tải lên và khóa data/erp.key. Sao lưu volume cùng MongoDB. Nếu chuyển từ máy chủ chạy Node trực tiếp, chuyển dữ liệu trong data vào volume tương ứng, cấp quyền cho người dùng node trong image và kiểm tra ảnh trước khi chuyển lưu lượng. Tệp cấu hình và dữ liệu local không tự động được sao chép lên VPS.

## Tra cứu nhật ký

Docker Compose thu cả stdout và stderr, tự xoay vòng tối đa 3 tệp, mỗi tệp 10 MB cho mỗi container. Nhật ký cũ có thể mất khi thay container. Đặt `LOG_LEVEL` trong `.env` trên máy chủ và tạo lại container để áp dụng. Không cần thêm GitHub Secret.

Theo dõi trực tiếp hoặc tìm đơn SV123 trên VPS bằng các lệnh sau.

```sh
docker compose logs --tail 100 -f sunvina
docker compose logs --no-log-prefix --since 24h sunvina 2>&1 | grep -E '"recordId":123[,}]'
```

Sự kiện `record.created` xác nhận MongoDB đã lưu yêu cầu. Xem `erp.sync_finished` để biết kết quả. Trạng thái `sent` nghĩa là ERP xác nhận thành công, `pending` nghĩa là thiếu cấu hình hoặc chưa có xác nhận thành công, còn `failed` cho biết có ngoại lệ. Nếu gặp `erp.sync_storage_failed`, kiểm tra MongoDB và đối chiếu mã SV trên ERP trước khi gửi lại để tránh trùng. Trường `trigger` phân biệt lần gửi ban đầu (`auto`) và lần gửi thủ công (`admin`).

## Lỗi cổng và triển khai

PORT bắt buộc là số thập phân từ 1 đến 65535, không thêm số 0 ở đầu. Khi chạy Node trực tiếp, nếu cổng bị chiếm hoặc thiếu quyền, ứng dụng báo lỗi và thoát với mã 1. Ứng dụng không tự chuyển cổng. Khi chạy Docker, nếu cổng trên host đã bị chiếm, Compose sẽ báo lỗi lúc thay container. Kiểm tra tiến trình hoặc container chiếm cổng và cấu hình reverse proxy trước khi triển khai lại.

Nếu kiểm tra cấu hình hoặc kết nối MongoDB trước triển khai thất bại, script dừng trước khi thay container. Nếu bản mới không hoạt động, script báo lỗi ngay cả khi đã khôi phục thành công bản trước. Nếu không tải được image cũ hoặc container cũ không healthy, script trả mã 2. Khi đó cần kiểm tra log, cổng và kết nối MongoDB trên VPS.
