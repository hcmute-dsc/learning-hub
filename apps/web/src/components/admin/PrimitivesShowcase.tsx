'use client';

import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-styles';
import { FormField } from '@/components/ui/FormField';
import { Icon } from '@/components/ui/Icon';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/primitives/accordion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/primitives/alert-dialog';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/primitives/breadcrumb';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/primitives/card';
import { Checkbox } from '@/components/ui/primitives/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/primitives/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/primitives/dropdown-menu';
import { Input } from '@/components/ui/primitives/input';
import { Label } from '@/components/ui/primitives/label';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/primitives/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/primitives/popover';
import { Progress } from '@/components/ui/primitives/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/primitives/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/primitives/select';
import { Separator } from '@/components/ui/primitives/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/primitives/sheet';
import { Skeleton } from '@/components/ui/primitives/skeleton';
import { Switch } from '@/components/ui/primitives/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/primitives/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives/tabs';
import { Textarea } from '@/components/ui/primitives/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/primitives/tooltip';

/** Made-up rows: /admin/ui must never show real members' data. */
const DEMO_ROWS = [
  { name: 'Thành viên A', track: 'Docker cơ bản', progress: 80 },
  { name: 'Thành viên B', track: 'SQL 30 ngày', progress: 35 },
  { name: 'Thành viên C', track: 'GitHub Actions cơ bản', progress: 100 },
];

/**
 * /admin/ui, second half (learning-hub#285): every shadcn/ui primitive in
 * components/ui/primitives, with Vietnamese sample text, so a colour or spacing change
 * can be checked in both themes. A client component because the overlays and the toast
 * need event handlers.
 */
export function PrimitivesShowcase() {
  return (
    <>
      <Block title="Hộp thoại (Dialog, AlertDialog, Sheet)">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger className={buttonClass({ variant: 'secondary' })}>
              Mở Dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Đổi tên hiển thị</DialogTitle>
                <DialogDescription>Tên này hiện trên bảng xếp hạng và hồ sơ.</DialogDescription>
              </DialogHeader>
              <FormField id="demo-dialog-name" label="Tên hiển thị">
                {(p) => <Input {...p} defaultValue="Minh" />}
              </FormField>
              <DialogFooter showCloseButton>
                <Button>Lưu</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger className={buttonClass({ variant: 'danger' })}>
              Gỡ dự án
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Gỡ dự án khỏi trang trưng bày?</AlertDialogTitle>
                <AlertDialogDescription>
                  Dự án sẽ không còn hiện công khai. Bạn có thể đăng lại sau.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction variant="danger">Gỡ dự án</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Sheet>
            <SheetTrigger className={buttonClass({ variant: 'secondary' })}>Mở Sheet</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Docker cơ bản</SheetTitle>
                <SheetDescription>
                  Panel trượt bên cạnh, ví dụ chi tiết một ô trên bản đồ học.
                </SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </div>
      </Block>

      <Block title="Menu, Popover, Tooltip, Toast">
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger className={buttonClass({ variant: 'secondary' })}>
              Thao tác
              <Icon name="expand" size="sm" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Bài nộp</DropdownMenuLabel>
              <DropdownMenuItem>Xem chi tiết</DropdownMenuItem>
              <DropdownMenuItem>Giao cho mentor khác</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Trả lại hàng đợi</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Popover>
            <PopoverTrigger className={buttonClass({ variant: 'secondary' })}>
              Mở Popover
            </PopoverTrigger>
            <PopoverContent>
              <p className="text-sm">Popover chứa nội dung tương tác nhỏ, ví dụ một bộ lọc.</p>
            </PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger className={buttonClass({ variant: 'ghost' })} aria-label="Sao chép">
              <Icon name="copy" size="sm" />
            </TooltipTrigger>
            <TooltipContent>Sao chép lệnh</TooltipContent>
          </Tooltip>

          <Button variant="secondary" onClick={() => toast.success('Đã lưu hồ sơ')}>
            Toast thành công
          </Button>
          <Button variant="secondary" onClick={() => toast.error('Chưa gửi được câu hỏi')}>
            Toast lỗi
          </Button>
        </div>
      </Block>

      <Block title="Form (Input, Textarea, Select, Checkbox, Radio, Switch)">
        <div className="grid max-w-md gap-4">
          <FormField id="demo-input" label="Link repo" hint="Ví dụ: https://github.com/ten/repo">
            {(p) => <Input {...p} placeholder="https://github.com/…" />}
          </FormField>
          <FormField id="demo-textarea" label="Câu hỏi">
            {(p) => <Textarea {...p} placeholder="Mô tả bạn đang kẹt ở đâu" />}
          </FormField>
          <div className="grid gap-1.5">
            <Label htmlFor="demo-select">Lộ trình</Label>
            <Select defaultValue="docker-basics">
              <SelectTrigger id="demo-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="docker-basics">Docker cơ bản</SelectItem>
                <SelectItem value="sql-30-days">SQL 30 ngày</SelectItem>
                <SelectItem value="github-actions-basics">GitHub Actions cơ bản</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="demo-check" defaultChecked />
            <Label htmlFor="demo-check">Nhận email khi có review mới</Label>
          </div>
          <RadioGroup defaultValue="week" aria-label="Nhắc học">
            <div className="flex items-center gap-2">
              <RadioGroupItem value="day" id="demo-day" />
              <Label htmlFor="demo-day">Mỗi ngày</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="week" id="demo-week" />
              <Label htmlFor="demo-week">Mỗi tuần</Label>
            </div>
          </RadioGroup>
          <div className="flex items-center gap-2">
            <Switch id="demo-switch" />
            <Label htmlFor="demo-switch">Hiện hồ sơ công khai</Label>
          </div>
        </div>
      </Block>

      <Block title="Tabs, Accordion, Breadcrumb">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/tracks">Lộ trình</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/tracks/docker-basics">Docker cơ bản</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Chương 1</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Tabs defaultValue="windows" className="max-w-md">
          <TabsList>
            <TabsTrigger value="windows">Windows</TabsTrigger>
            <TabsTrigger value="macos">macOS</TabsTrigger>
            <TabsTrigger value="linux">Linux</TabsTrigger>
          </TabsList>
          <TabsContent value="windows" className="text-sm">
            Cài Docker Desktop từ trang chủ Docker.
          </TabsContent>
          <TabsContent value="macos" className="text-sm">
            Cài Docker Desktop bản Apple Silicon hoặc Intel.
          </TabsContent>
          <TabsContent value="linux" className="text-sm">
            Cài Docker Engine theo hướng dẫn của bản phân phối.
          </TabsContent>
        </Tabs>
        <Accordion type="single" collapsible className="max-w-md">
          <AccordionItem value="a">
            <AccordionTrigger>Bài nộp bao lâu thì được review?</AccordionTrigger>
            <AccordionContent>Thường trong 3 ngày. Quá hạn thì mentor khác nhận.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Có cần cài Docker trên máy không?</AccordionTrigger>
            <AccordionContent>
              Có, mỗi bài đều có hướng dẫn cài cho từng hệ điều hành.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Block>

      <Block title="Card, Table, Progress, Pagination, Skeleton, Separator">
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle>Docker cơ bản</CardTitle>
            <CardDescription>8 chương · khoảng 12 giờ</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Progress value={40} aria-label="Tiến độ" />
            <p className="muted">Đã xong 4/10 bài</p>
          </CardContent>
          <CardFooter>
            <Button size="sm">Học tiếp</Button>
          </CardFooter>
        </Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thành viên</TableHead>
              <TableHead>Lộ trình</TableHead>
              <TableHead className="text-right">Tiến độ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DEMO_ROWS.map((row) => (
              <TableRow key={row.name}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{row.track}</TableCell>
                <TableCell className="text-right">{row.progress}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#" />
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="#">1</PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="#" isActive>
                2
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext href="#" />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
        <Separator />
        <div className="flex max-w-sm items-center gap-3" aria-label="Đang tải">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      </Block>
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
