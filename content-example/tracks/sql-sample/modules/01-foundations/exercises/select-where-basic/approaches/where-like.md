Ý tưởng: `LIKE` khớp một mẫu, `%` là chuỗi bất kỳ. Phù hợp khi bạn chỉ nhớ một phần của giá trị.

```sql
SELECT name
FROM customers
WHERE city LIKE '%Hồ Chí Minh';
```

Khi nào dùng: tìm theo tiền tố hoặc hậu tố. Với bài này, `=` đơn giản và rõ hơn; `LIKE` chậm hơn khi bảng lớn vì không dùng được chỉ mục theo cách tương tự.
