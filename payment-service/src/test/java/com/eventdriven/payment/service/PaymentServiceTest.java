
package com.eventdriven.payment.service;

import com.eventdriven.payment.entity.Payment;
import com.eventdriven.payment.entity.PaymentStatus;
import com.eventdriven.payment.event.PaymentRefundRequestedEvent;
import com.eventdriven.payment.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @InjectMocks
    private PaymentService paymentService;

    private PaymentRefundRequestedEvent refundEvent;

    @BeforeEach
    void setUp() {
        refundEvent = PaymentRefundRequestedEvent.builder()
                .orderId(1L)
                .reason("Inventory unavailable")
                .build();
    }

    @Test
    void refundPayment_shouldRefundSuccessfulPayment() {
        Payment payment = Payment.builder()
                .orderId(1L)
                .status(PaymentStatus.SUCCEEDED)
                .build();

        when(paymentRepository.findByOrderId(1L))
                .thenReturn(Optional.of(payment));

        paymentService.refundPayment(refundEvent);

        assertEquals(PaymentStatus.REFUNDED, payment.getStatus());
        verify(paymentRepository).save(payment);
    }

    @Test
    void refundPayment_shouldSkipAlreadyRefundedPayment() {
        Payment payment = Payment.builder()
                .orderId(1L)
                .status(PaymentStatus.REFUNDED)
                .build();

        when(paymentRepository.findByOrderId(1L))
                .thenReturn(Optional.of(payment));

        paymentService.refundPayment(refundEvent);

        assertEquals(PaymentStatus.REFUNDED, payment.getStatus());
        verify(paymentRepository, never()).save(any(Payment.class));
    }

    @Test
    void refundPayment_shouldNotRefundFailedPayment() {
        Payment payment = Payment.builder()
                .orderId(1L)
                .status(PaymentStatus.FAILED)
                .build();

        when(paymentRepository.findByOrderId(1L))
                .thenReturn(Optional.of(payment));

        paymentService.refundPayment(refundEvent);

        assertEquals(PaymentStatus.FAILED, payment.getStatus());
        verify(paymentRepository, never()).save(any(Payment.class));
    }
}
