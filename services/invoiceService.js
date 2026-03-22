const PDFDocument = require('pdfkit');

const generateInvoice = (order, res) => {
    console.log("generateInvoice started for order ID:", order?._id);
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ margin: 50 });
            
            let buffers = [];
            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => {
                const pdfData = Buffer.concat(buffers);
                console.log("generateInvoice successfully created PDF buffer for order ID:", order?._id);
                resolve(pdfData);
            });

            // Header
            doc.fillColor('#444444')
                .fontSize(20)
                .text('QuickStyle', 50, 57)
                .fontSize(10)
                .text('123 Fashion Street', 200, 65, { align: 'right' })
                .text('Tech City, Hyderabad, 500081', 200, 80, { align: 'right' })
                .moveDown();

            // Invoice Title
            doc.fillColor('#000000')
                .fontSize(20)
                .text('INVOICE', 50, 130);

            // Customer Details
            doc.fontSize(10)
                .text(`Order Number: ${order._id}`, 50, 160)
                .text(`Date: ${new Date(order.createdAt).toLocaleDateString()}`, 50, 175)
                .text(`Payment Status: ${order.paymentStatus}`, 50, 190)
                .text(`Payment Method: ${order.paymentMethod}`, 50, 205);
            
            if (order.userId) {
                doc.text(`Customer Name: ${order.userId.name || 'Customer'}`, 300, 160)
                   .text(`Email: ${order.userId.email || 'N/A'}`, 300, 175);
            }

            // Delivery Address
            if (order.deliveryAddress) {
                const addr = order.deliveryAddress;
                doc.text('Shipping Address:', 300, 205)
                   .text(`${addr.street || ''}`, 300, 220)
                   .text(`${addr.city || ''}, ${addr.state || ''} ${addr.zip || ''}`, 300, 235);
            }

            // Table Header
            doc.moveTo(50, 275).lineTo(550, 275).stroke();
            doc.fontSize(10).font('Helvetica-Bold')
                .text('Item', 50, 285)
                .text('Quantity', 280, 285, { width: 90, align: 'right' })
                .text('Price', 370, 285, { width: 90, align: 'right' })
                .text('Total', 460, 285, { width: 90, align: 'right' });
            doc.moveTo(50, 305).lineTo(550, 305).stroke();

            // Table Body
            let position = 320;
            doc.font('Helvetica');
            order.items.forEach(item => {
                const itemTotal = item.quantity * item.price;
                doc.text(item.name || 'Product', 50, position, { width: 230 })
                   .text(item.quantity.toString(), 280, position, { width: 90, align: 'right' })
                   .text(`Rs. ${item.price.toFixed(2)}`, 370, position, { width: 90, align: 'right' })
                   .text(`Rs. ${itemTotal.toFixed(2)}`, 460, position, { width: 90, align: 'right' });
                position += 20;
            });

            // Summary
            doc.moveTo(50, position).lineTo(550, position).stroke();
            position += 15;
            
            // Assume 40 is delivery fee as per order controller logic (or you can calculate it based on totalAmount vs items sum)
            const itemsSum = order.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
            const deliveryFee = order.totalAmount - itemsSum;

            doc.font('Helvetica-Bold')
               .text('Subtotal:', 370, position, { width: 90, align: 'right' })
               .text(`Rs. ${itemsSum.toFixed(2)}`, 460, position, { width: 90, align: 'right' });
            position += 20;

            doc.text('Delivery Fee:', 370, position, { width: 90, align: 'right' })
               .text(`Rs. ${deliveryFee.toFixed(2)}`, 460, position, { width: 90, align: 'right' });
            position += 20;

            doc.fontSize(12)
               .text('Total Amount:', 370, position, { width: 90, align: 'right' })
               .text(`Rs. ${order.totalAmount.toFixed(2)}`, 460, position, { width: 90, align: 'right' });

            // Footer
            doc.fontSize(10).font('Helvetica')
                .text('Thank you for shopping with QuickStyle!', 50, position + 50, { align: 'center', width: 500 });
                
             // New Policy Note
             doc.fontSize(9)
                .text('* Return Policy Update: We only provide replacements (max 2 times per item). No refunds.', 50, position + 70, { align: 'center', width: 500, color: '#666666' });

            doc.end();
            
        } catch (error) {
            console.error("Error in generateInvoice:", error);
            reject(error);
        }
    });
};

module.exports = { generateInvoice };
