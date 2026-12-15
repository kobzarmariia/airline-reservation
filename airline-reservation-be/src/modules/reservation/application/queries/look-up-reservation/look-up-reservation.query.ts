export interface LookUpReservationQueryProps {
  reservationId: string;
  email: string;
}

export class LookUpReservationQuery {
  readonly reservationId: string;
  readonly email: string;

  constructor(props: LookUpReservationQueryProps) {
    this.reservationId = props.reservationId;
    this.email = props.email;
    Object.freeze(this);
  }
}
