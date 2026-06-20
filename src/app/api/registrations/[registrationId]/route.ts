import { failure, ok } from "@/lib/api";
import { getRegistrationByToken } from "@/server/registration/registration-service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ registrationId: string }> },
) {
  try {
    const { registrationId } = await context.params;
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const registration = await getRegistrationByToken(registrationId, token);
    return ok({
      id: registration.id,
      orderId: registration.orderId,
      status: registration.status,
      participantName: registration.participantName,
      priceSnapshot: registration.priceSnapshot,
      holdExpiresAt: registration.holdExpiresAt,
      confirmedAt: registration.confirmedAt,
      lecture: {
        id: registration.lecture.id,
        topic: registration.lecture.topic,
        startsAt: registration.lecture.startsAt,
        venue: registration.lecture.venue,
      },
      paymentStatus: registration.payment?.status,
    });
  } catch (error) {
    return failure(error);
  }
}
