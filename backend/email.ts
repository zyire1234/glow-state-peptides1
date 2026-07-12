import { db, Order, OrderItem } from './db';

export interface EmailLog {
  to: string;
  subject: string;
  html: string;
  sentAt: string;
}

export async function sendAdminOrderNotification(order: Order, items: OrderItem[]): Promise<boolean> {
  const adminEmail = 'Glowstatepeps@hotmail.com';
  const subject = `[NEW ORDER REQUEST] Order #${order.id} - ${order.customer_name}`;
  
  const itemsHtml = items.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #ddd;">${item.product_name}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">$${Number(item.price).toFixed(2)} AUD</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">$${(Number(item.price) * item.quantity).toFixed(2)} AUD</td>
    </tr>
  `).join('');

  const paymentDetailsHtml = order.payment_method === 'bank_transfer' 
    ? `
      <div style="background-color: #f0f4f8; padding: 15px; border-left: 4px solid #0056b3; margin-top: 20px;">
        <h4 style="margin-top: 0; color: #0056b3;">Bank Transfer Payment Method Selected</h4>
        <p style="margin: 5px 0;"><strong>Customer must pay manually to:</strong></p>
        <p style="margin: 5px 0;">Account Name: Glow State Peptides</p>
        <p style="margin: 5px 0;">BSB: 084034</p>
        <p style="margin: 5px 0;">Account Number: 949761471</p>
        <p style="margin: 5px 0; color: #d9534f;"><strong>Instruction:</strong> Use name as reference and send proof of payment.</p>
      </div>
    `
    : `
      <div style="background-color: #fbf0f8; padding: 15px; border-left: 4px solid #9b30b5; margin-top: 20px;">
        <h4 style="margin-top: 0; color: #9b30b5;">PayPal Invoice Requested (Manual)</h4>
        <p style="margin: 5px 0;"><strong>Action Required:</strong> Send a manual PayPal Invoice for <strong>$${(order.total_amount * 1.03).toFixed(2)} AUD</strong> (including 3% PayPal fee) to customer email: <strong>${order.customer_email}</strong>.</p>
        <p style="margin: 5px 0; color: #9b30b5;">Original Order Total: $${order.total_amount.toFixed(2)} AUD | With 3% Fee: $${(order.total_amount * 1.03).toFixed(2)} AUD</p>
      </div>
    `;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <div style="text-align: center; border-bottom: 2px solid #5a30b5; padding-bottom: 15px; margin-bottom: 20px;">
        <h2 style="color: #5a30b5; margin: 0;">Glow State Peptides</h2>
        <p style="color: #666; margin: 5px 0 0 0;">Brisbane, Queensland, Australia | Nationwide Shipping</p>
      </div>
      
      <h3 style="color: #333;">New Order Request Received!</h3>
      <p>A customer has placed a new order request on your website. No funds have been taken. Please review the details below:</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
        <h4 style="margin-top: 0; color: #333; border-bottom: 1px solid #ddd; padding-bottom: 5px;">Customer & Shipping Details</h4>
        <p style="margin: 5px 0;"><strong>Name:</strong> ${order.customer_name}</p>
        <p style="margin: 5px 0;"><strong>Email:</strong> <a href="mailto:${order.customer_email}">${order.customer_email}</a></p>
        <p style="margin: 5px 0;"><strong>Shipping Address:</strong> ${order.customer_address}</p>
        <p style="margin: 5px 0;"><strong>Order ID:</strong> #${order.id}</p>
        <p style="margin: 5px 0;"><strong>Date:</strong> ${new Date(order.created_at).toLocaleString('en-AU', { timeZone: 'Australia/Brisbane' })} (Brisbane Time)</p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <thead>
          <tr style="background: #f2f2f2;">
            <th style="padding: 10px; text-align: left; border-bottom: 2px solid #ddd;">Product</th>
            <th style="padding: 10px; text-align: center; border-bottom: 2px solid #ddd;">Qty</th>
            <th style="padding: 10px; text-align: right; border-bottom: 2px solid #ddd;">Price</th>
            <th style="padding: 10px; text-align: right; border-bottom: 2px solid #ddd;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          <tr>
            <td colspan="3" style="padding: 10px; text-align: right; font-weight: bold;">Subtotal:</td>
            <td style="padding: 10px; text-align: right; font-weight: bold;">$${order.total_amount.toFixed(2)} AUD</td>
          </tr>
          <tr>
            <td colspan="3" style="padding: 10px; text-align: right; font-weight: bold; color: #5a30b5;">Estimated Total:</td>
            <td style="padding: 10px; text-align: right; font-weight: bold; color: #5a30b5; font-size: 1.1em;">$${order.total_amount.toFixed(2)} AUD</td>
          </tr>
        </tbody>
      </table>

      ${paymentDetailsHtml}

      <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 15px;">
        <p>This is an automated request notification from the Glow State Peptides website.</p>
        <p>For support, contact <a href="mailto:Glowstatepeps@hotmail.com">Glowstatepeps@hotmail.com</a></p>
      </div>
    </div>
  `;

  // Write to console
  console.log(`\n==================================================`);
  console.log(`EMAIL SENT TO ADMIN [${adminEmail}]`);
  console.log(`Subject: ${subject}`);
  console.log(`--------------------------------------------------`);
  console.log(`[Customer] Name: ${order.customer_name}, Email: ${order.customer_email}`);
  console.log(`[Method] ${order.payment_method.toUpperCase()}`);
  console.log(`[Items] ${items.map(i => `${i.product_name} x${i.quantity}`).join(', ')}`);
  console.log(`[Total] $${order.total_amount.toFixed(2)} AUD`);
  console.log(`==================================================\n`);

  // Log inside activities database so it can be previewed in the Admin UI
  await db.logActivity('email_sent', JSON.stringify({
    to: adminEmail,
    subject,
    html,
    orderId: order.id
  }));

  return true;
}

export async function sendCustomerOrderConfirmation(order: Order, items: OrderItem[]): Promise<boolean> {
  const subject = `Order Request Received #${order.id} - Glow State Peptides`;
  
  const itemsHtml = items.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #ddd;">${item.product_name}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">$${Number(item.price).toFixed(2)} AUD</td>
    </tr>
  `).join('');

  const instructionsHtml = order.payment_method === 'bank_transfer'
    ? `
      <div style="background-color: #f0f4f8; padding: 20px; border-radius: 6px; border-left: 4px solid #0056b3; margin-top: 20px;">
        <h3 style="margin-top: 0; color: #0056b3;">How to Pay via Bank Transfer</h3>
        <p>Please complete your bank transfer manually using the details below. We will prepare your order as soon as payment is confirmed.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <tr>
            <td style="padding: 5px 0; font-weight: bold; width: 140px;">Account Name:</td>
            <td style="padding: 5px 0;">Glow State Peptides</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">BSB:</td>
            <td style="padding: 5px 0; font-family: monospace; font-size: 1.1em;">084034</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">Account Number:</td>
            <td style="padding: 5px 0; font-family: monospace; font-size: 1.1em;">949761471</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">Amount:</td>
            <td style="padding: 5px 0; font-weight: bold; color: #d9534f;">$${order.total_amount.toFixed(2)} AUD</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">Reference:</td>
            <td style="padding: 5px 0; color: #d9534f; font-weight: bold;">${order.customer_name}</td>
          </tr>
        </table>
        
        <p style="margin-bottom: 0; font-weight: bold; color: #333;">
          ⚠️ CRITICAL INSTRUCTION: Use your full name as the payment reference and reply to this email (or send to Glowstatepeps@hotmail.com) with your screenshot or proof of payment.
        </p>
      </div>
    `
    : `
      <div style="background-color: #fbf0f8; padding: 20px; border-radius: 6px; border-left: 4px solid #9b30b5; margin-top: 20px;">
        <h3 style="margin-top: 0; color: #9b30b5;">What Happens Next (PayPal Invoice)</h3>
        <p>You have selected <strong>PayPal Invoice</strong>. We will manually send an invoice to your email address shortly.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <tr>
            <td style="padding: 5px 0; font-weight: bold; width: 140px;">Order Subtotal:</td>
            <td style="padding: 5px 0;">$${order.total_amount.toFixed(2)} AUD</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">PayPal Fee (3%):</td>
            <td style="padding: 5px 0;">$${(order.total_amount * 0.03).toFixed(2)} AUD</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; font-weight: bold;">Invoice Total:</td>
            <td style="padding: 5px 0; font-weight: bold; color: #9b30b5;">$${(order.total_amount * 1.03).toFixed(2)} AUD</td>
          </tr>
        </table>
        
        <p style="margin-bottom: 0; font-weight: bold; color: #333;">
          You will receive a notification from PayPal with the payment link. Upon receipt of payment, we will ship your items. Note: A 3% PayPal fee applies.
        </p>
      </div>
    `;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <div style="text-align: center; border-bottom: 2px solid #5a30b5; padding-bottom: 15px; margin-bottom: 20px;">
        <h2 style="color: #5a30b5; margin: 0;">Glow State Peptides</h2>
        <p style="color: #666; margin: 5px 0 0 0;">Brisbane, Australia | Australia-wide Shipping</p>
      </div>
      
      <p>Hi ${order.customer_name},</p>
      <p>Thank you for submitting an order request with <strong>Glow State Peptides</strong>! Your order request has been received, and we have reserved your items.</p>
      
      <p>Please note: <strong>No funds have been charged</strong>. This is a manual order request system.</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 4px; margin: 20px 0;">
        <h4 style="margin-top: 0; color: #333;">Shipping Address Details</h4>
        <p style="margin: 5px 0;">${order.customer_address.replace(/\n/g, '<br>')}</p>
        <p style="margin: 5px 0;"><strong>Order ID:</strong> #${order.id}</p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <thead>
          <tr style="background: #f2f2f2;">
            <th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Product</th>
            <th style="padding: 10px; text-align: center; border-bottom: 1px solid #ddd;">Qty</th>
            <th style="padding: 10px; text-align: right; border-bottom: 1px solid #ddd;">Price</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          <tr>
            <td colspan="2" style="padding: 10px; text-align: right; font-weight: bold;">Total Order Amount:</td>
            <td style="padding: 10px; text-align: right; font-weight: bold; color: #5a30b5; font-size: 1.1em;">$${order.total_amount.toFixed(2)} AUD</td>
          </tr>
        </tbody>
      </table>

      ${instructionsHtml}

      <div style="margin-top: 30px; background-color: #fcf8e3; border: 1px solid #faebcc; padding: 15px; border-radius: 4px; font-size: 14px; color: #8a6d3b;">
        <strong>Important Shipping Info:</strong> We ship Australia-wide from Brisbane, QLD. Orders are dispatched within 24 hours of manual payment confirmation.
      </div>

      <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 15px;">
        <p>If you have any questions, simply reply to this email or write to <a href="mailto:Glowstatepeps@hotmail.com">Glowstatepeps@hotmail.com</a>.</p>
        <p>© 2026 Glow State Peptides. Brisbane, Australia.</p>
      </div>
    </div>
  `;

  // Write to console
  console.log(`\n==================================================`);
  console.log(`EMAIL SENT TO CUSTOMER [${order.customer_email}]`);
  console.log(`Subject: ${subject}`);
  console.log(`--------------------------------------------------`);
  console.log(`Instructions logged for ${order.payment_method.toUpperCase()}`);
  console.log(`==================================================\n`);

  // Log in activities as well for simulation preview
  await db.logActivity('email_sent', JSON.stringify({
    to: order.customer_email,
    subject,
    html,
    orderId: order.id
  }));

  return true;
}

export async function sendAdminStatusUpdateNotification(order: Order, type: string): Promise<boolean> {
  const adminEmail = 'Glowstatepeps@hotmail.com';
  const subject = `[ACTIVITY UPDATE] Order #${order.id} status changed to ${order.status}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h3 style="color: #5a30b5;">Order Status Update</h3>
      <p>An order status update occurred on the website:</p>
      <div style="background: #f9f9f9; padding: 15px; border-radius: 4px; margin: 20px 0;">
        <p><strong>Order ID:</strong> #${order.id}</p>
        <p><strong>Customer:</strong> ${order.customer_name} (${order.customer_email})</p>
        <p><strong>New Status:</strong> <span style="background: #e2e8f0; padding: 2px 8px; border-radius: 4px; font-weight: bold;">${order.status.toUpperCase()}</span></p>
        <p><strong>Update Type:</strong> ${type}</p>
        <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
      </div>
      <p>Log in to the Admin Dashboard to manage this order.</p>
    </div>
  `;

  console.log(`[Email Alert] Admin notified of status change for Order #${order.id}`);
  
  await db.logActivity('email_sent', JSON.stringify({
    to: adminEmail,
    subject,
    html,
    orderId: order.id
  }));

  return true;
}
