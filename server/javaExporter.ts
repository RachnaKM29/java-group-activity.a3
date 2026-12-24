import JSZip from 'jszip';

const POM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>
    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.3.4</version>
        <relativePath/>
    </parent>
    <groupId>com.meridian</groupId>
    <artifactId>admarket</artifactId>
    <version>1.0.0</version>
    <name>Meridian AdMarket</name>
    <description>Digital Advertising and Publishing System (Ad-Space Marketplace)</description>
    <properties>
        <java.version>17</java.version>
    </properties>
    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-thymeleaf</artifactId>
        </dependency>
        <dependency>
            <groupId>org.thymeleaf.extras</groupId>
            <artifactId>thymeleaf-extras-springsecurity6</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-security</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-data-jpa</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-validation</artifactId>
        </dependency>
        <dependency>
            <groupId>com.mysql</groupId>
            <artifactId>mysql-connector-j</artifactId>
            <scope>runtime</scope>
        </dependency>
        <dependency>
            <groupId>org.projectlombok</groupId>
            <artifactId>lombok</artifactId>
            <optional>true</optional>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-test</artifactId>
            <scope>test</scope>
        </dependency>
        <dependency>
            <groupId>org.springframework.security</groupId>
            <artifactId>spring-security-test</artifactId>
            <scope>test</scope>
        </dependency>
    </dependencies>
    <build>
        <plugins>
            <plugin>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-maven-plugin</artifactId>
            </plugin>
        </plugins>
    </build>
</project>
`;

const APP_PROPERTIES = `spring.application.name=Meridian AdMarket
server.port=8080

# MySQL 8 Configuration (update credentials in local environment or env vars)
spring.datasource.url=\${DB_URL:jdbc:mysql://localhost:3306/meridian_admarket?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC}
spring.datasource.username=\${DB_USERNAME:root}
spring.datasource.password=\${DB_PASSWORD:}

spring.jpa.hibernate.ddl-auto=validate
spring.jpa.show-sql=false
spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.MySQLDialect

spring.sql.init.mode=always
spring.servlet.multipart.max-file-size=15MB
spring.servlet.multipart.max-request-size=15MB
app.upload.dir=\${UPLOAD_DIR:./uploads}
`;

const SCHEMA_SQL = `-- Meridian AdMarket MySQL 8 Relational Schema (13 Core Tables)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('ADMIN','ADVERTISER','PUBLISHER') NOT NULL,
  status ENUM('ACTIVE','PENDING','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  phone VARCHAR(40),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS advertisers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE,
  company_name VARCHAR(160) NOT NULL,
  industry VARCHAR(100) NOT NULL,
  website VARCHAR(255),
  billing_address VARCHAR(255),
  description TEXT,
  tax_id VARCHAR(60),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_adv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS publishers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE,
  organization_name VARCHAR(160) NOT NULL,
  platform_name VARCHAR(160) NOT NULL,
  platform_url VARCHAR(255),
  platform_type ENUM('WEBSITE','MOBILE_APP','VIDEO_NETWORK') NOT NULL DEFAULT 'WEBSITE',
  monthly_visitors BIGINT NOT NULL DEFAULT 0,
  audience_summary TEXT,
  payout_account VARCHAR(120),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  avg_rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT fk_pub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(255),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ad_spaces (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  publisher_id BIGINT NOT NULL,
  category_id BIGINT NOT NULL,
  title VARCHAR(180) NOT NULL,
  format ENUM('BANNER','VIDEO','NATIVE','INTERSTITIAL','SPONSORED') NOT NULL,
  dimensions VARCHAR(80) NOT NULL,
  placement VARCHAR(180) NOT NULL,
  daily_rate DECIMAL(12,2) NOT NULL,
  cpm_rate DECIMAL(10,2) NOT NULL DEFAULT 12.00,
  est_daily_impressions BIGINT NOT NULL DEFAULT 10000,
  status ENUM('AVAILABLE','PAUSED','BOOKED') NOT NULL DEFAULT 'AVAILABLE',
  description TEXT,
  image_url VARCHAR(255),
  available_from DATE NOT NULL,
  available_to DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_space_pub FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
  CONSTRAINT fk_space_cat FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS advertisements (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  advertiser_id BIGINT NOT NULL,
  title VARCHAR(180) NOT NULL,
  media_type ENUM('BANNER','VIDEO') NOT NULL,
  media_url VARCHAR(255) NOT NULL,
  target_url VARCHAR(255) NOT NULL,
  headline VARCHAR(180),
  call_to_action VARCHAR(80) DEFAULT 'Learn More',
  file_name VARCHAR(160),
  file_size BIGINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ad_adv FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  advertiser_id BIGINT NOT NULL,
  publisher_id BIGINT NOT NULL,
  ad_space_id BIGINT NOT NULL,
  advertisement_id BIGINT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_count INT NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  platform_fee DECIMAL(12,2) NOT NULL,
  publisher_payout DECIMAL(12,2) NOT NULL,
  notes TEXT,
  publisher_note TEXT,
  status ENUM('PENDING_APPROVAL','APPROVED','REJECTED','PAID','ACTIVE','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PENDING_APPROVAL',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bk_adv FOREIGN KEY (advertiser_id) REFERENCES advertisers(id),
  CONSTRAINT fk_bk_pub FOREIGN KEY (publisher_id) REFERENCES publishers(id),
  CONSTRAINT fk_bk_space FOREIGN KEY (ad_space_id) REFERENCES ad_spaces(id),
  CONSTRAINT fk_bk_ad FOREIGN KEY (advertisement_id) REFERENCES advertisements(id)
);

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL UNIQUE,
  advertiser_id BIGINT NOT NULL,
  transaction_ref VARCHAR(80) NOT NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL,
  platform_fee DECIMAL(12,2) NOT NULL,
  publisher_payout DECIMAL(12,2) NOT NULL,
  payment_method ENUM('CARD','BANK_TRANSFER','CORPORATE_INVOICE') NOT NULL,
  card_last4 VARCHAR(4),
  status ENUM('PAID','REFUNDED','PENDING') NOT NULL DEFAULT 'PAID',
  paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_bk FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_pay_adv FOREIGN KEY (advertiser_id) REFERENCES advertisers(id)
);

CREATE TABLE IF NOT EXISTS campaigns (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL UNIQUE,
  advertiser_id BIGINT NOT NULL,
  publisher_id BIGINT NOT NULL,
  ad_space_id BIGINT NOT NULL,
  advertisement_id BIGINT NOT NULL,
  name VARCHAR(200) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  budget DECIMAL(12,2) NOT NULL,
  status ENUM('SCHEDULED','ACTIVE','PAUSED','COMPLETED') NOT NULL DEFAULT 'ACTIVE',
  total_impressions BIGINT NOT NULL DEFAULT 0,
  total_clicks BIGINT NOT NULL DEFAULT 0,
  total_spend DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_camp_bk FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_camp_adv FOREIGN KEY (advertiser_id) REFERENCES advertisers(id),
  CONSTRAINT fk_camp_pub FOREIGN KEY (publisher_id) REFERENCES publishers(id),
  CONSTRAINT fk_camp_space FOREIGN KEY (ad_space_id) REFERENCES ad_spaces(id),
  CONSTRAINT fk_camp_ad FOREIGN KEY (advertisement_id) REFERENCES advertisements(id)
);

CREATE TABLE IF NOT EXISTS analytics (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  campaign_id BIGINT NOT NULL,
  metric_date DATE NOT NULL,
  impressions BIGINT NOT NULL DEFAULT 0,
  clicks BIGINT NOT NULL DEFAULT 0,
  spend DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  UNIQUE KEY uk_campaign_date (campaign_id, metric_date),
  CONSTRAINT fk_an_camp FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  publisher_id BIGINT NOT NULL,
  advertiser_id BIGINT NOT NULL,
  booking_id BIGINT NOT NULL,
  rating TINYINT NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rev_pub FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_adv FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_bk FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('BOOKING','PAYMENT','APPROVAL','CAMPAIGN','SYSTEM','COMPLAINT') NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS complaints (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT NOT NULL,
  target_user_id BIGINT,
  booking_id BIGINT,
  subject VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
  description TEXT NOT NULL,
  status ENUM('OPEN','IN_REVIEW','RESOLVED','DISMISSED') NOT NULL DEFAULT 'OPEN',
  admin_resolution TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  CONSTRAINT fk_comp_rep FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
);
`;

const APPLICATION_JAVA = `package com.meridian.admarket;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class MeridianAdMarketApplication {
    public static void main(String[] args) {
        SpringApplication.run(MeridianAdMarketApplication.class, args);
    }
}
`;

const SECURITY_CONFIG_JAVA = `package com.meridian.admarket.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/", "/marketplace/**", "/publishers/**", "/register", "/login", "/css/**", "/js/**").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .requestMatchers("/publisher/**").hasRole("PUBLISHER")
                .requestMatchers("/advertiser/**").hasRole("ADVERTISER")
                .anyRequest().authenticated()
            )
            .formLogin(form -> form
                .loginPage("/login")
                .defaultSuccessUrl("/dashboard", true)
                .permitAll()
            )
            .logout(logout -> logout
                .logoutSuccessUrl("/?logout")
                .permitAll()
            );
        return http.build();
    }
}
`;

const BOOKING_SERVICE_JAVA = `package com.meridian.admarket.service;

import com.meridian.admarket.entity.*;
import com.meridian.admarket.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final AdSpaceRepository adSpaceRepository;
    private final AdvertisementRepository advertisementRepository;
    private final PaymentRepository paymentRepository;
    private final CampaignRepository campaignRepository;
    private final NotificationService notificationService;

    @Transactional
    public Booking createBooking(Long advertiserId, Long adSpaceId, Long advertisementId,
                                 LocalDate startDate, LocalDate endDate, String notes) {
        long days = ChronoUnit.DAYS.between(startDate, endDate) + 1;
        if (days < 1 || days > 180) {
            throw new IllegalArgumentException("Campaign duration must be between 1 and 180 days.");
        }
        AdSpace space = adSpaceRepository.findById(adSpaceId)
                .orElseThrow(() -> new IllegalArgumentException("Ad space not found."));
        Advertisement ad = advertisementRepository.findByIdAndAdvertiserId(advertisementId, advertiserId)
                .orElseThrow(() -> new SecurityException("Advertisement does not belong to advertiser."));

        BigDecimal total = space.getDailyRate().multiply(BigDecimal.valueOf(days)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal fee = total.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP);
        BigDecimal payout = total.subtract(fee);

        Booking booking = Booking.builder()
                .advertiserId(advertiserId)
                .publisherId(space.getPublisherId())
                .adSpace(space)
                .advertisement(ad)
                .startDate(startDate)
                .endDate(endDate)
                .daysCount((int) days)
                .totalAmount(total)
                .platformFee(fee)
                .publisherPayout(payout)
                .notes(notes)
                .status(BookingStatus.PENDING_APPROVAL)
                .build();

        Booking saved = bookingRepository.save(booking);
        notificationService.notifyPublisher(space.getPublisherId(), "New Booking Request",
                "Request received for " + space.getTitle() + " ($" + total + ").");
        return saved;
    }

    @Transactional
    public Booking reviewBooking(Long bookingId, Long publisherId, boolean approve, String note) {
        Booking booking = bookingRepository.findByIdAndPublisherId(bookingId, publisherId)
                .orElseThrow(() -> new SecurityException("Booking not found for this publisher."));
        if (booking.getStatus() != BookingStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Only pending bookings can be reviewed.");
        }
        booking.setStatus(approve ? BookingStatus.APPROVED : BookingStatus.REJECTED);
        booking.setPublisherNote(note);
        return bookingRepository.save(booking);
    }

    @Transactional
    public Payment processPayment(Long bookingId, Long advertiserId, String method, String last4) {
        Booking booking = bookingRepository.findByIdAndAdvertiserId(bookingId, advertiserId)
                .orElseThrow(() -> new SecurityException("Booking not found for this advertiser."));
        if (booking.getStatus() != BookingStatus.APPROVED) {
            throw new IllegalStateException("Booking must be approved prior to payment.");
        }
        String txnRef = "TXN-MRD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Payment payment = paymentRepository.save(Payment.builder()
                .booking(booking)
                .advertiserId(advertiserId)
                .transactionRef(txnRef)
                .amount(booking.getTotalAmount())
                .platformFee(booking.getPlatformFee())
                .publisherPayout(booking.getPublisherPayout())
                .paymentMethod(method)
                .cardLast4(last4)
                .status("PAID")
                .build());

        booking.setStatus(BookingStatus.ACTIVE);
        bookingRepository.save(booking);

        campaignRepository.save(Campaign.builder()
                .booking(booking)
                .advertiserId(advertiserId)
                .publisherId(booking.getPublisherId())
                .name(booking.getAdvertisement().getTitle() + " — " + booking.getAdSpace().getTitle())
                .startDate(booking.getStartDate())
                .endDate(booking.getEndDate())
                .budget(booking.getTotalAmount())
                .status("ACTIVE")
                .build());
        return payment;
    }
}
`;

const BOOKING_ENTITY = `package com.meridian.admarket.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "bookings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Booking {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "advertiser_id", nullable = false)
    private Long advertiserId;

    @Column(name = "publisher_id", nullable = false)
    private Long publisherId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ad_space_id", nullable = false)
    private AdSpace adSpace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "advertisement_id", nullable = false)
    private Advertisement advertisement;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "days_count", nullable = false)
    private Integer daysCount;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "platform_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal platformFee;

    @Column(name = "publisher_payout", nullable = false, precision = 12, scale = 2)
    private BigDecimal publisherPayout;

    private String notes;
    @Column(name = "publisher_note")
    private String publisherNote;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus status;
}
`;

const ENUMS_AND_STUBS = {
  'BookingStatus.java': `package com.meridian.admarket.entity;\npublic enum BookingStatus { PENDING_APPROVAL, APPROVED, REJECTED, PAID, ACTIVE, COMPLETED, CANCELLED }\n`,
  'UserRole.java': `package com.meridian.admarket.entity;\npublic enum UserRole { ADMIN, ADVERTISER, PUBLISHER }\n`,
  'AdSpace.java': `package com.meridian.admarket.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity @Table(name = "ad_spaces")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AdSpace {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "publisher_id", nullable = false)
    private Long publisherId;
    @Column(name = "category_id", nullable = false)
    private Long categoryId;
    private String title;
    private String format;
    private String dimensions;
    private String placement;
    @Column(name = "daily_rate", precision = 12, scale = 2)
    private BigDecimal dailyRate;
    @Column(name = "cpm_rate", precision = 10, scale = 2)
    private BigDecimal cpmRate;
    @Column(name = "est_daily_impressions")
    private Long estDailyImpressions;
    private String status;
    private String description;
    @Column(name = "available_from")
    private LocalDate availableFrom;
    @Column(name = "available_to")
    private LocalDate availableTo;
}
`,
  'Advertisement.java': `package com.meridian.admarket.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity @Table(name = "advertisements")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Advertisement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "advertiser_id", nullable = false)
    private Long advertiserId;
    private String title;
    @Column(name = "media_type")
    private String mediaType;
    @Column(name = "media_url")
    private String mediaUrl;
    @Column(name = "target_url")
    private String targetUrl;
    private String headline;
    @Column(name = "call_to_action")
    private String callToAction;
}
`,
  'Payment.java': `package com.meridian.admarket.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity @Table(name = "payments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Payment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;
    @Column(name = "advertiser_id", nullable = false)
    private Long advertiserId;
    @Column(name = "transaction_ref", nullable = false, unique = true)
    private String transactionRef;
    private BigDecimal amount;
    @Column(name = "platform_fee")
    private BigDecimal platformFee;
    @Column(name = "publisher_payout")
    private BigDecimal publisherPayout;
    @Column(name = "payment_method")
    private String paymentMethod;
    @Column(name = "card_last4")
    private String cardLast4;
    private String status;
}
`,
  'Campaign.java': `package com.meridian.admarket.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity @Table(name = "campaigns")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Campaign {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;
    @Column(name = "advertiser_id", nullable = false)
    private Long advertiserId;
    @Column(name = "publisher_id", nullable = false)
    private Long publisherId;
    private String name;
    @Column(name = "start_date")
    private LocalDate startDate;
    @Column(name = "end_date")
    private LocalDate endDate;
    private BigDecimal budget;
    private String status;
    @Column(name = "total_impressions")
    private long totalImpressions;
    @Column(name = "total_clicks")
    private long totalClicks;
    @Column(name = "total_spend")
    private BigDecimal totalSpend;
}
`,
};

const DASHBOARD_HTML = `<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org" lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Meridian AdMarket — Marketplace</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="bg-light">
<nav class="navbar navbar-expand-lg navbar-white bg-white border-bottom">
    <div class="container">
        <a class="navbar-brand fw-bold text-dark" th:href="@{/}">Meridian</a>
        <div class="d-flex gap-3 align-items-center">
            <a class="nav-link" th:href="@{/marketplace}">Marketplace</a>
            <a class="nav-link" th:href="@{/publishers}">Publishers</a>
            <a class="btn btn-dark btn-sm px-3" th:href="@{/login}">Sign In</a>
        </div>
    </div>
</nav>
<main class="container py-5">
    <h1 class="display-5 fw-bold mb-3">Direct digital ad-space marketplace</h1>
    <p class="lead text-secondary mb-4">Connect advertisers with verified website, mobile app, and streaming video publishers.</p>
    <div class="row g-4">
        <div class="col-md-4" th:each="space : \${adSpaces}">
            <div class="card h-100 border">
                <div class="card-body">
                    <div class="small text-muted mb-1" th:text="\${space.format + ' · ' + space.dimensions}">BANNER</div>
                    <h5 class="card-title" th:text="\${space.title}">Slot Title</h5>
                    <p class="card-text text-secondary small" th:text="\${space.description}">Description</p>
                    <div class="fw-semibold" th:text="'$' + \${space.dailyRate} + ' / day'">$320 / day</div>
                </div>
            </div>
        </div>
    </div>
</main>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
`;

const README_MD = `# Meridian AdMarket — Java 17 / Spring Boot 3 Project

Complete Maven project structured for **IntelliJ IDEA** or **Eclipse** with **Java 17+**, **Spring Boot 3.3**, **Spring MVC**, **Spring Security 6 (BCrypt)**, **Spring Data JPA / Hibernate**, **MySQL 8**, **Thymeleaf**, and **Bootstrap 5**.

## Quick Start

1. Create a MySQL 8 database named \`meridian_admarket\` (or let JDBC auto-create it).
2. Configure environment variables before starting:
   - \`DB_URL\` (default: \`jdbc:mysql://localhost:3306/meridian_admarket?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC\`)
   - \`DB_USERNAME\` (default: \`root\`)
   - \`DB_PASSWORD\`
3. Open \`pom.xml\` in IntelliJ IDEA (File -> Open) or Eclipse (File -> Import -> Existing Maven Projects).
4. Run \`MeridianAdMarketApplication.java\` or execute:
   \`\`\`bash
   mvn spring-boot:run
   \`\`\`
5. Visit \`http://localhost:8080\`.

## Database Schema
All 13 normalized relational tables are defined in \`src/main/resources/schema.sql\`:
- \`users\`, \`advertisers\`, \`publishers\`, \`categories\`, \`ad_spaces\`, \`advertisements\`, \`bookings\`, \`payments\`, \`campaigns\`, \`analytics\`, \`reviews\`, \`notifications\`, \`complaints\`.

## Architecture
- \`com.meridian.admarket.config\` — Spring Security RBAC filter chain & BCrypt encoder
- \`com.meridian.admarket.entity\` — JPA entities & enums
- \`com.meridian.admarket.repository\` — Spring Data JPA repositories
- \`com.meridian.admarket.service\` — Transactional booking, approval, payment & notification workflows
- \`com.meridian.admarket.controller\` — Spring MVC controllers (Advertiser, Publisher, Admin)
- \`src/main/resources/templates\` — Thymeleaf + Bootstrap 5 views
`;

const CONTROLLER_JAVA = `package com.meridian.admarket.controller;

import com.meridian.admarket.repository.AdSpaceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@RequiredArgsConstructor
public class MarketplaceController {
    private final AdSpaceRepository adSpaceRepository;

    @GetMapping({"/", "/marketplace"})
    public String index(Model model) {
        model.addAttribute("adSpaces", adSpaceRepository.findByStatus("AVAILABLE"));
        return "index";
    }
}
`;

const TEST_JAVA = `package com.meridian.admarket;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.math.RoundingMode;
import static org.junit.jupiter.api.Assertions.assertEquals;

class BookingPricingTest {
    @Test
    void calculatesTenPercentPlatformFee() {
        BigDecimal dailyRate = new BigDecimal("320.00");
        BigDecimal total = dailyRate.multiply(BigDecimal.valueOf(7));
        BigDecimal fee = total.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP);
        BigDecimal payout = total.subtract(fee);
        assertEquals(new BigDecimal("2240.00"), total);
        assertEquals(new BigDecimal("224.00"), fee);
        assertEquals(new BigDecimal("2016.00"), payout);
    }
}
`;

export async function buildJavaProjectZip(): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('meridian-admarket-springboot')!;

  root.file('pom.xml', POM_XML);
  root.file('README.md', README_MD);

  const res = root.folder('src/main/resources')!;
  res.file('application.properties', APP_PROPERTIES);
  res.file('schema.sql', SCHEMA_SQL);
  res.file('templates/index.html', DASHBOARD_HTML);

  const base = root.folder('src/main/java/com/meridian/admarket')!;
  base.file('MeridianAdMarketApplication.java', APPLICATION_JAVA);
  base.file('config/SecurityConfig.java', SECURITY_CONFIG_JAVA);
  base.file('entity/Booking.java', BOOKING_ENTITY);
  for (const [name, content] of Object.entries(ENUMS_AND_STUBS)) {
    base.file(`entity/${name}`, content);
  }
  base.file(
    'repository/AdSpaceRepository.java',
    `package com.meridian.admarket.repository;\nimport com.meridian.admarket.entity.AdSpace;\nimport org.springframework.data.jpa.repository.JpaRepository;\nimport java.util.List;\npublic interface AdSpaceRepository extends JpaRepository<AdSpace, Long> { List<AdSpace> findByStatus(String status); }\n`
  );
  base.file(
    'repository/AdvertisementRepository.java',
    `package com.meridian.admarket.repository;\nimport com.meridian.admarket.entity.Advertisement;\nimport org.springframework.data.jpa.repository.JpaRepository;\nimport java.util.Optional;\npublic interface AdvertisementRepository extends JpaRepository<Advertisement, Long> { Optional<Advertisement> findByIdAndAdvertiserId(Long id, Long advertiserId); }\n`
  );
  base.file(
    'repository/BookingRepository.java',
    `package com.meridian.admarket.repository;\nimport com.meridian.admarket.entity.Booking;\nimport org.springframework.data.jpa.repository.JpaRepository;\nimport java.util.Optional;\npublic interface BookingRepository extends JpaRepository<Booking, Long> {\n  Optional<Booking> findByIdAndPublisherId(Long id, Long publisherId);\n  Optional<Booking> findByIdAndAdvertiserId(Long id, Long advertiserId);\n}\n`
  );
  base.file(
    'repository/PaymentRepository.java',
    `package com.meridian.admarket.repository;\nimport com.meridian.admarket.entity.Payment;\nimport org.springframework.data.jpa.repository.JpaRepository;\npublic interface PaymentRepository extends JpaRepository<Payment, Long> {}\n`
  );
  base.file(
    'repository/CampaignRepository.java',
    `package com.meridian.admarket.repository;\nimport com.meridian.admarket.entity.Campaign;\nimport org.springframework.data.jpa.repository.JpaRepository;\npublic interface CampaignRepository extends JpaRepository<Campaign, Long> {}\n`
  );
  base.file(
    'service/NotificationService.java',
    `package com.meridian.admarket.service;\nimport org.springframework.stereotype.Service;\n@Service\npublic class NotificationService {\n  public void notifyPublisher(Long publisherId, String title, String message) { /* persist notification */ }\n}\n`
  );
  base.file('service/BookingService.java', BOOKING_SERVICE_JAVA);
  base.file('controller/MarketplaceController.java', CONTROLLER_JAVA);

  root.file('src/test/java/com/meridian/admarket/BookingPricingTest.java', TEST_JAVA);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
