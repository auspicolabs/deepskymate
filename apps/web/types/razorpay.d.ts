declare module "razorpay" {
  type RazorpayOrder = {
    id: string;
    amount: number | string;
    currency: string;
    receipt?: string;
    status?: string;
  };

  type RazorpayOptions = {
    key_id: string;
    key_secret: string;
  };

  export default class Razorpay {
    constructor(options: RazorpayOptions);
    orders: {
      create(options: {
        amount: number;
        currency: string;
        receipt?: string;
        notes?: Record<string, string>;
      }): Promise<RazorpayOrder>;
    };
  }
}
