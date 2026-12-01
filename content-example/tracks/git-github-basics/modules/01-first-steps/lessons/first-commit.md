---
uid: 0193a000-0000-7000-8000-000000000102
slug: first-commit
title: Commit đầu tiên
estimatedMinutes: 25
objectives:
  - Tạo repo, thêm file và commit
prerequisites:
  - git-github-basics/first-steps/what-is-git
terms: [init, repository, commit]
---

# Commit đầu tiên

Lệnh init biến thư mục hiện tại thành một repository. Sau đó mỗi commit chốt một thay đổi.

Tạo một file README trống. Lệnh khác nhau theo hệ điều hành, nên hub hiện chúng thành tab:

```powershell os=windows
New-Item README.md
```

```bash os=macos,linux
touch README.md
```

```bash
git init
git add README.md
git commit -m "Add README"
```
