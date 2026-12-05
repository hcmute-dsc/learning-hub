Ý tưởng: so sánh bằng đúng từng ký tự. Phù hợp khi bạn biết chính xác giá trị cần lọc.

```sql
SELECT name
FROM customers
WHERE city = 'TP. Hồ Chí Minh';
```

Khi nào dùng: cột có giá trị cố định (thành phố, trạng thái). Lưu ý: `=` phân biệt hoa thường tùy hệ quản trị CSDL.
