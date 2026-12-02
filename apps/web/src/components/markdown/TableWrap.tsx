'use client';

import { useRef, type ComponentPropsWithoutRef } from 'react';
import { scrollRegionProps, useOverflowFlag } from './use-overflow';

/**
 * A Markdown table. Wide tables scroll inside this box instead of squeezing the columns,
 * enter the Tab order only when they actually overflow (learning-hub#211), and on a phone
 * the edge with more to scroll to fades (learning-hub#103).
 */
export function TableWrap(props: ComponentPropsWithoutRef<'table'>) {
  const ref = useRef<HTMLDivElement>(null);
  const overflow = useOverflowFlag(ref);
  return (
    <div ref={ref} className="table-wrap" {...scrollRegionProps(overflow, 'Bảng dữ liệu')}>
      <table {...props} />
    </div>
  );
}
