// app/api/profile/delete-account/route.ts
import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { cloudinary } from '@/lib/cloudinary';
import { rateLimit } from '@/lib/rate-limit';

const deleteSchema = z.object({
  confirm: z.literal('HAPUS'),
  password: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();

  if (!session || session.user.role !== 'MEMBER') {
    return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });
  }

  const { success } = rateLimit(`delete-account:${session.user.id}`, { limit: 5, windowMs: 60 * 1000 });

  if (!success) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan, coba lagi sebentar' }, { status: 429 });
  }

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return NextResponse.json({ error: 'Ketik "HAPUS" untuk konfirmasi' }, { status: 400 });
  }

  const memberId = session.user.id;

  try {
    const member = await prisma.member.findUnique({
      where: { id: memberId },
      select: { id: true, password: true },
    });

    if (!member) {
      return NextResponse.json({ error: 'Akun tidak ditemukan' }, { status: 404 });
    }

    if (member.password) {
      const valid = parsed.data.password ? await bcrypt.compare(parsed.data.password, member.password) : false;

      if (!valid) {
        return NextResponse.json({ error: 'Password salah' }, { status: 400 });
      }
    }

    const [orderCount, paidCount] = await Promise.all([prisma.order.count({ where: { memberId } }), prisma.registration.count({ where: { memberId, amountPaid: { gt: 0 } } })]);

    if (orderCount + paidCount > 0) {
      // Pesanan dan pembayaran event adalah catatan transaksi, jadi akun dianonimkan, bukan dihapus
      await prisma.$transaction([
        prisma.registration.deleteMany({ where: { memberId, amountPaid: 0 } }),
        prisma.passwordResetToken.deleteMany({ where: { memberId } }),
        prisma.profileView.deleteMany({ where: { memberId } }),
        prisma.member.update({
          where: { id: memberId },
          data: {
            name: 'Akun Dihapus',
            email: `deleted-${memberId}@deleted.invalid`,
            phone: null,
            password: null,
            birthDate: null,
            bio: null,
            avatarUrl: null,
            instagram: null,
            strava: null,
            tiktok: null,
            shareCode: null,
            isSharingEnabled: false,
            isStaff: false,
          },
        }),
      ]);
    } else {
      await prisma.member.delete({ where: { id: memberId } });
    }

    try {
      await cloudinary.uploader.destroy(`kawan-pelarian/members/avatars/${memberId}`, { invalidate: true });
    } catch (cloudError) {
      console.error('Gagal hapus avatar saat hapus akun:', cloudError);
    }

    return NextResponse.json({ message: 'Akun berhasil dihapus' });
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
