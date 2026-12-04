import { NextRequest, NextResponse } from 'next/server';
import { getOrderById, updateOrderStatus } from '@/server/db/repositories/orders';
import { authorizeSellerRequest } from '@/server/auth/authorization';
import { OrderStatus } from '@/types/domain';

const VALID_STATUSES: OrderStatus[] = [
  'pending',
  'accepted',
  'processing',
  'ready_for_delivery',
  'shipped',
  'delivered',
  'cancelled',
  'rejected',
  'returned',
];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const body = await request.json();
    const { status, rejectionReason } = body;

    if (!status || !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const authorization = await authorizeSellerRequest(request, undefined, { requireActive: true });
    if (!authorization.ok) {
      return NextResponse.json(
        { error: authorization.message },
        { status: authorization.status }
      );
    }

    const order = await getOrderById(id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    if (order.seller_id !== authorization.sellerId) {
      return NextResponse.json({ error: 'You do not own this order.' }, { status: 403 });
    }

    const result = await updateOrderStatus(id, status as OrderStatus, {
      rejection_reason: rejectionReason,
    });
    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Failed to update order status.' }, {
        status: result.error === 'Order not found' ? 404 : 400,
      });
    }

    return NextResponse.json({ success: true, order: result.order });
  } catch (error: any) {
    console.error('Failed to update order status:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update order status' },
      { status: 400 }
    );
  }
}
