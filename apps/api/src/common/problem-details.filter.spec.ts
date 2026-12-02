import { NotFoundException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { z } from 'zod';
import { DomainError } from './errors';
import { toProblem } from './problem-details.filter';

describe('toProblem', () => {
  it('keeps the code and status of domain errors', () => {
    const p = toProblem(DomainError.conflict('Already enrolled'), 'req-1');
    expect(p).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      title: 'Already enrolled',
      requestId: 'req-1',
    });
    expect(p.type).toBe('https://hub.hcmute-dsc.io.vn/errors/conflict');
  });

  it('uses Vietnamese default messages for DomainError factories (#255)', () => {
    expect(DomainError.notFound('Submission').message).toBe('Không tìm thấy bài nộp.');
    expect(DomainError.notFound('Discord link').message).toBe('Không tìm thấy nội dung này.');
    expect(DomainError.forbidden().message).toBe('Bạn không có quyền thực hiện thao tác này.');
    expect(DomainError.unauthenticated().message).toContain('Phiên đăng nhập');
    expect(DomainError.accountPending().message).toContain('chờ Ban chủ nhiệm duyệt');
  });

  it('turns Zod errors into 422 with Vietnamese title and field paths', () => {
    const result = z.object({ pageSize: z.number().max(100) }).safeParse({ pageSize: 500 });
    const p = toProblem(result.error);
    expect(p.status).toBe(422);
    expect(p.code).toBe('VALIDATION_FAILED');
    expect(p.title).toBe('Dữ liệu chưa hợp lệ, hãy kiểm tra lại.');
    expect(p.errors?.[0].path).toBe('pageSize');
  });

  it('maps ThrottlerException to 429 with Vietnamese title', () => {
    const p = toProblem(new ThrottlerException());
    expect(p.status).toBe(429);
    expect(p.code).toBe('RATE_LIMITED');
    expect(p.title).toContain('quá nhanh');
  });

  it('maps Nest HTTP exceptions by status', () => {
    expect(toProblem(new NotFoundException()).code).toBe('NOT_FOUND');
  });

  it('hides unknown errors behind a generic Vietnamese 500', () => {
    const p = toProblem(new Error('db password is hunter2'));
    expect(p).toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      title: 'Có lỗi phía máy chủ. Thử lại sau ít phút.',
    });
    expect(JSON.stringify(p)).not.toContain('hunter2');
  });
});
